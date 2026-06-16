/**
 * All HTTP routes. The shapes returned here are the @draft/shared contract types — the
 * single seam with the Expo app.
 */

import { Hono } from "hono";
import type {
  GetFriendsResponse,
  GetLeaderboardResponse,
  GetMeResponse,
  GetPlayerValueResponse,
  GetPlayersResponse,
  GetUserResponse,
  LeaderboardEntry,
  PatchMeRequest,
  PatchMeResponse,
  PostClaimRequest,
  PostClaimResponse,
  PostFriendshipRequest,
  PostFriendshipResponse,
} from "@draft/shared";
import { convictionSlots } from "@draft/shared";
import type { HonoEnv } from "../env.js";
import { requireAuth } from "../middleware/auth.js";
import { certFromId, newClaimId } from "../db/cert.js";
import {
  cardsForClaims,
  getActiveValueConfig,
  getClaimsForPlayer,
  getClaimsForUser,
  getMilestonesForPlayer,
  getPlayer,
  getPlayerEvents,
  getUser,
  getValueHistory,
  insertClaim,
  patchUser,
  searchPlayers,
  upsertUserFromClerk,
} from "../db/queries.js";

/** Leaderboard milestone bonus fallback if the config omits it (placeholder metric). */
const DEFAULT_MILESTONE_BONUS = 5.0;

export const api = new Hono<HonoEnv>();

api.get("/health", (c) => c.json({ ok: true }));

// ── Authenticated user routes ────────────────────────────────────────────────
api.use("/me", requireAuth);
api.use("/me/*", requireAuth);
api.use("/claims", requireAuth);
api.use("/friendships", requireAuth);
api.use("/friends", requireAuth);

api.get("/me", async (c) => {
  const userId = c.get("userId");
  const user = await upsertUserFromClerk(c.env.DB, userId, c.get("userClaims").handle ?? null);
  const cards = await cardsForClaims(c.env.DB, await getClaimsForUser(c.env.DB, userId));
  return c.json<GetMeResponse>({ user, cards });
});

api.patch("/me", async (c) => {
  const userId = c.get("userId");
  await upsertUserFromClerk(c.env.DB, userId, c.get("userClaims").handle ?? null);
  const body = (await c.req.json()) as PatchMeRequest;
  const user = await patchUser(c.env.DB, userId, body);
  return c.json<PatchMeResponse>({ user });
});

// Search/browse the full player universe (any NBA player, paginated).
api.get("/players", async (c) => {
  const query = c.req.query("query") ?? null;
  const cursor = c.req.query("cursor") ?? null;
  const limitParam = c.req.query("limit");
  const limit = limitParam ? Math.min(Math.max(1, parseInt(limitParam, 10) || 20), 1000) : 20;
  const { players, next_cursor } = await searchPlayers(c.env.DB, query, cursor, limit);
  return c.json<GetPlayersResponse>({ query, players, next_cursor });
});

api.post("/claims", async (c) => {
  const userId = c.get("userId");
  await upsertUserFromClerk(c.env.DB, userId, c.get("userClaims").handle ?? null);
  const body = (await c.req.json()) as PostClaimRequest;
  const config = await getActiveValueConfig(c.env.DB);
  const validSlots = convictionSlots(config.slot_cap);

  if (!body.player_id || !validSlots.includes(body.slot_used)) {
    return c.json({ error: { code: "bad_request", message: "player_id and a valid slot_used required" } }, 400);
  }
  const player = await getPlayer(c.env.DB, body.player_id);
  if (!player) {
    return c.json({ error: { code: "not_found", message: "player not found" } }, 404);
  }

  const id = newClaimId();
  const result = await insertClaim(c.env.DB, {
    id,
    user_id: userId,
    player_id: body.player_id,
    slot_used: body.slot_used,
    cert_number: certFromId(id),
    // value_at_pick is captured here, once, from the player's current value — immutable thereafter.
    value_at_pick: player.current_value ?? 0,
    value_version: player.value_version ?? config.version,
    slot_cap: config.slot_cap,
  });

  if (result.status === "cap_reached") {
    return c.json({ error: { code: "cap_reached", message: `all ${config.slot_cap} conviction slots are used` } }, 409);
  }

  const card = (await cardsForClaims(c.env.DB, [result.claim]))[0];
  if (!card) {
    return c.json({ error: { code: "internal", message: "could not build claim card" } }, 500);
  }
  return c.json<PostClaimResponse>(
    { card, already_existed: result.status === "exists" },
    result.status === "exists" ? 200 : 201,
  );
});

api.get("/leaderboard", async (c) => {
  const config = await getActiveValueConfig(c.env.DB);
  const bonus = config.trajectory_bonus_per_milestone ?? DEFAULT_MILESTONE_BONUS;

  // Per-call trajectory: current player value vs. the immutable value_at_pick.
  const trajRows = await c.env.DB.prepare(
    `SELECT cl.user_id, u.handle, u.favorite_team,
            cv.value_at_pick AS at_pick, p.current_value AS current
     FROM claims cl
     JOIN conviction cv ON cv.claim_id = cl.id
     JOIN players p ON p.id = cl.player_id
     JOIN users u ON u.id = cl.user_id
     WHERE p.current_value IS NOT NULL AND cv.value_at_pick > 0`,
  ).all<{ user_id: string; handle: string | null; favorite_team: string | null; at_pick: number; current: number }>();

  // Milestones earned since each call's pick date.
  const msRows = await c.env.DB.prepare(
    `SELECT cl.user_id, COUNT(*) AS n
     FROM claims cl
     JOIN milestones m ON m.player_id = cl.player_id AND m.achieved_at >= cl.claimed_at
     GROUP BY cl.user_id`,
  ).all<{ user_id: string; n: number }>();
  const milestoneCount = new Map<string, number>();
  for (const r of msRows.results ?? []) milestoneCount.set(r.user_id, r.n);

  type Acc = { user: LeaderboardEntry["user"]; pctSum: number; calls: number };
  const byUser = new Map<string, Acc>();
  for (const r of trajRows.results ?? []) {
    const acc = byUser.get(r.user_id) ?? {
      user: { id: r.user_id, handle: r.handle, favorite_team: r.favorite_team },
      pctSum: 0,
      calls: 0,
    };
    acc.pctSum += ((r.current - r.at_pick) / r.at_pick) * 100;
    acc.calls += 1;
    byUser.set(r.user_id, acc);
  }

  const r1 = (n: number) => Math.round(n * 10) / 10;
  const entries: LeaderboardEntry[] = [...byUser.entries()]
    .map(([userId, acc]) => {
      const trajectory_pct = acc.calls ? r1(acc.pctSum / acc.calls) : 0;
      const milestone_count = milestoneCount.get(userId) ?? 0;
      return {
        rank: 0,
        user: acc.user,
        trajectory_pct,
        milestone_count,
        score: r1(trajectory_pct + milestone_count * bonus),
        is_placeholder_metric: true,
      };
    })
    .sort((a, b) => b.score - a.score)
    .map((e, i) => ({ ...e, rank: i + 1 }));

  return c.json<GetLeaderboardResponse>({ entries });
});

api.get("/players/:player_id/value", async (c) => {
  const playerId = c.req.param("player_id");
  const player = await getPlayer(c.env.DB, playerId);
  if (!player) return c.json({ error: { code: "not_found", message: "player not found" } }, 404);

  const history = await getValueHistory(c.env.DB, playerId);
  const milestones = await getMilestonesForPlayer(c.env.DB, playerId);
  const events = await getPlayerEvents(c.env.DB, playerId);
  const claims = await getClaimsForPlayer(c.env.DB, playerId);
  const also_claimed_by: GetPlayerValueResponse["also_claimed_by"] = [];
  for (const claim of claims) {
    const u = await getUser(c.env.DB, claim.user_id);
    if (u) also_claimed_by.push({ id: u.id, handle: u.handle });
  }
  return c.json<GetPlayerValueResponse>({ player, history, milestones, events, also_claimed_by });
});

api.get("/users/:id", async (c) => {
  const user = await getUser(c.env.DB, c.req.param("id"));
  if (!user) return c.json({ error: { code: "not_found", message: "user not found" } }, 404);
  const cards = await cardsForClaims(c.env.DB, await getClaimsForUser(c.env.DB, user.id));
  return c.json<GetUserResponse>({ user, cards });
});

api.post("/friendships", async (c) => {
  const userId = c.get("userId");
  const body = (await c.req.json()) as PostFriendshipRequest;
  if (!body.friend_id || body.friend_id === userId) {
    return c.json({ error: { code: "bad_request", message: "valid friend_id required" } }, 400);
  }
  await c.env.DB.prepare(
    `INSERT INTO friendships (user_id, friend_id, status) VALUES (?, ?, 'pending')
     ON CONFLICT(user_id, friend_id) DO NOTHING`,
  ).bind(userId, body.friend_id).run();
  return c.json<PostFriendshipResponse>({
    friendship: { user_id: userId, friend_id: body.friend_id, status: "pending" },
  }, 201);
});

api.get("/friends", async (c) => {
  const userId = c.get("userId");
  const res = await c.env.DB.prepare(
    "SELECT friend_id FROM friendships WHERE user_id = ? AND status IN ('pending','accepted')",
  ).bind(userId).all<{ friend_id: string }>();
  const friends: GetFriendsResponse["friends"] = [];
  for (const row of res.results ?? []) {
    const user = await getUser(c.env.DB, row.friend_id);
    if (!user) continue;
    const cards = await cardsForClaims(c.env.DB, await getClaimsForUser(c.env.DB, user.id));
    friends.push({ user, cards });
  }
  return c.json<GetFriendsResponse>({ friends });
});

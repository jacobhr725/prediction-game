/**
 * All HTTP routes. The shapes returned here are the @draft/shared contract types — the
 * single seam with the Expo app.
 */

import { Hono } from "hono";
import type {
  GetFriendsResponse,
  GetGradeResponse,
  GetLeaderboardResponse,
  GetMeResponse,
  GetPlayersResponse,
  GetUserResponse,
  LeaderboardEntry,
  PatchMeRequest,
  PatchMeResponse,
  PostAdminGradeRequest,
  PostAdminGradeResponse,
  PostClaimRequest,
  PostClaimResponse,
  PostFriendshipRequest,
  PostFriendshipResponse,
  Tier,
} from "@draft/shared";
import type { HonoEnv } from "../env.js";
import { requireAdmin, requireAuth } from "../middleware/auth.js";
import { adminSetGrade } from "../grading.js";
import { certFromId, newClaimId } from "../db/cert.js";
import {
  cardsForClaims,
  ensureGradeRow,
  getClaimsForPlayer,
  getClaimsForUser,
  getGrade,
  getPlayer,
  getPlayersByTier,
  getUser,
  insertClaim,
  patchUser,
  upsertUserFromClerk,
} from "../db/queries.js";

const TIERS: Tier[] = ["lottery", "first_round", "second_round"];
/** Met-expectation midpoint; leaderboard scores grade above this (clarification #4). */
const EXPECTATION_MIDPOINT = 5.5;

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

api.get("/players", async (c) => {
  const tier = (c.req.query("tier") as Tier) || "lottery";
  if (!TIERS.includes(tier)) {
    return c.json({ error: { code: "bad_request", message: "invalid tier" } }, 400);
  }
  const players = await getPlayersByTier(c.env.DB, tier);
  return c.json<GetPlayersResponse>({ tier, players });
});

api.post("/claims", async (c) => {
  const userId = c.get("userId");
  await upsertUserFromClerk(c.env.DB, userId, c.get("userClaims").handle ?? null);
  const body = (await c.req.json()) as PostClaimRequest;

  if (!body.player_id || !TIERS.includes(body.slot_used)) {
    return c.json({ error: { code: "bad_request", message: "player_id and valid slot_used required" } }, 400);
  }
  const player = await getPlayer(c.env.DB, body.player_id);
  if (!player) {
    return c.json({ error: { code: "not_found", message: "player not found" } }, 404);
  }

  const id = newClaimId();
  const { claim, already_existed } = await insertClaim(c.env.DB, {
    id,
    user_id: userId,
    player_id: body.player_id,
    slot_used: body.slot_used,
    cert_number: certFromId(id),
  });
  const grade = await ensureGradeRow(c.env.DB, claim.player_id);
  const claimPlayer = (await getPlayer(c.env.DB, claim.player_id))!;
  return c.json<PostClaimResponse>(
    { card: { claim, player: claimPlayer, grade }, already_existed },
    already_existed ? 200 : 201,
  );
});

api.get("/leaderboard", async (c) => {
  // Score = sum of (grade − met-expectation midpoint) over each user's GRADED claims.
  // Rewards bold late hits, penalizes busts. FLAGGED placeholder formula (#4).
  const rows = await c.env.DB.prepare(
    `SELECT cl.user_id, u.handle, u.favorite_team, g.grade, g.band
     FROM claims cl
     JOIN grades g ON g.player_id = cl.player_id
     JOIN users u ON u.id = cl.user_id
     WHERE g.state = 'graded' AND g.grade IS NOT NULL`,
  ).all<{ user_id: string; handle: string | null; favorite_team: string | null; grade: number; band: LeaderboardEntry["best_band"] }>();

  const byUser = new Map<string, LeaderboardEntry & { _bestGrade: number }>();
  for (const r of rows.results ?? []) {
    const e = byUser.get(r.user_id) ?? {
      rank: 0,
      user: { id: r.user_id, handle: r.handle, favorite_team: r.favorite_team },
      score: 0,
      graded_cards: 0,
      best_band: null,
      _bestGrade: -Infinity,
    };
    e.score += r.grade - EXPECTATION_MIDPOINT;
    e.graded_cards += 1;
    if (r.grade > e._bestGrade) {
      e._bestGrade = r.grade;
      e.best_band = r.band;
    }
    byUser.set(r.user_id, e);
  }

  const entries = [...byUser.values()]
    .sort((a, b) => b.score - a.score)
    .map(({ _bestGrade, ...e }, i) => ({ ...e, score: Math.round(e.score * 10) / 10, rank: i + 1 }));
  return c.json<GetLeaderboardResponse>({ entries });
});

api.get("/grades/:player_id", async (c) => {
  const playerId = c.req.param("player_id");
  const grade = (await getGrade(c.env.DB, playerId)) ?? (await ensureGradeRow(c.env.DB, playerId));
  const claims = await getClaimsForPlayer(c.env.DB, playerId);
  const also_claimed_by: GetGradeResponse["also_claimed_by"] = [];
  for (const claim of claims) {
    const u = await getUser(c.env.DB, claim.user_id);
    if (u) also_claimed_by.push({ id: u.id, handle: u.handle });
  }
  return c.json<GetGradeResponse>({ grade, also_claimed_by });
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

// ── Admin (gated) ────────────────────────────────────────────────────────────
api.use("/admin/*", requireAdmin);
api.post("/admin/grades", async (c) => {
  const body = (await c.req.json()) as PostAdminGradeRequest;
  if (!body.player_id) {
    return c.json({ error: { code: "bad_request", message: "player_id required" } }, 400);
  }
  try {
    const grade = await adminSetGrade(c.env, body);
    return c.json<PostAdminGradeResponse>({ grade });
  } catch (e) {
    return c.json({ error: { code: "bad_request", message: (e as Error).message } }, 400);
  }
});

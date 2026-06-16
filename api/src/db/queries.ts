/**
 * Thin typed query layer over D1. Raw SQL (no ORM) keeps the immutability guarantees and
 * the JSON config decode transparent. Every function takes the D1Database binding.
 */

import type {
  CardView,
  Claim,
  ConvictionTrajectory,
  Milestone,
  Player,
  PlayerEvent,
  User,
  ValueConfig,
  ValueSnapshot,
} from "@draft/shared";
import { trajectory } from "../engine/index.js";

const ISO = () => new Date().toISOString();
const DAY = () => ISO().slice(0, 10); // YYYY-MM-DD — one snapshot per player per day

export async function getActiveValueConfig(db: D1Database): Promise<ValueConfig> {
  const row = await db
    .prepare("SELECT config FROM value_config ORDER BY created_at DESC, version DESC LIMIT 1")
    .first<{ config: string }>();
  if (!row) throw new Error("no value_config seeded — run migrations");
  return JSON.parse(row.config) as ValueConfig;
}

export async function upsertUserFromClerk(
  db: D1Database,
  userId: string,
  handle: string | null,
): Promise<User> {
  await db
    .prepare(
      `INSERT INTO users (id, handle, created_at) VALUES (?, ?, ?)
       ON CONFLICT(id) DO NOTHING`,
    )
    .bind(userId, handle, ISO())
    .run();
  const user = await getUser(db, userId);
  if (!user) throw new Error("user upsert failed");
  return user;
}

export async function getUser(db: D1Database, userId: string): Promise<User | null> {
  return db.prepare("SELECT * FROM users WHERE id = ?").bind(userId).first<User>();
}

export async function patchUser(
  db: D1Database,
  userId: string,
  fields: { handle?: string; favorite_team?: string; location?: string },
): Promise<User> {
  const sets: string[] = [];
  const vals: unknown[] = [];
  for (const key of ["handle", "favorite_team", "location"] as const) {
    if (fields[key] !== undefined) {
      sets.push(`${key} = ?`);
      vals.push(fields[key]);
    }
  }
  if (sets.length) {
    vals.push(userId);
    await db.prepare(`UPDATE users SET ${sets.join(", ")} WHERE id = ?`).bind(...vals).run();
  }
  const user = await getUser(db, userId);
  if (!user) throw new Error("user not found");
  return user;
}

export async function getPlayer(db: D1Database, playerId: string): Promise<Player | null> {
  return db.prepare("SELECT * FROM players WHERE id = ?").bind(playerId).first<Player>();
}

/** Search/browse the player universe. `cursor` is a numeric offset; returns one page. */
export async function searchPlayers(
  db: D1Database,
  query: string | null,
  cursor: string | null,
  limit = 20,
): Promise<{ players: Player[]; next_cursor: string | null }> {
  const offset = cursor ? Math.max(0, parseInt(cursor, 10) || 0) : 0;
  const like = query ? `%${query.trim()}%` : null;
  // Fetch limit+1 to know whether another page exists.
  const res = like
    ? await db
        .prepare(
          `SELECT * FROM players WHERE name LIKE ? OR team LIKE ?
           ORDER BY current_value DESC, name LIMIT ? OFFSET ?`,
        )
        .bind(like, like, limit + 1, offset)
        .all<Player>()
    : await db
        .prepare(`SELECT * FROM players ORDER BY current_value DESC, name LIMIT ? OFFSET ?`)
        .bind(limit + 1, offset)
        .all<Player>();
  const rows = res.results ?? [];
  const hasMore = rows.length > limit;
  return {
    players: rows.slice(0, limit),
    next_cursor: hasMore ? String(offset + limit) : null,
  };
}

export async function setPlayerCurrentValue(
  db: D1Database,
  playerId: string,
  value: number,
  version: string,
  at: string,
): Promise<void> {
  await db
    .prepare("UPDATE players SET current_value = ?, value_version = ?, value_updated_at = ? WHERE id = ?")
    .bind(value, version, at, playerId)
    .run();
}

export async function getValueHistory(db: D1Database, playerId: string): Promise<ValueSnapshot[]> {
  const res = await db
    .prepare("SELECT * FROM value_snapshots WHERE player_id = ? ORDER BY as_of")
    .bind(playerId)
    .all<ValueSnapshot>();
  return res.results ?? [];
}

export async function writeValueSnapshot(
  db: D1Database,
  playerId: string,
  value: number,
  version: string,
  asOf: string = DAY(),
): Promise<void> {
  await db
    .prepare(
      `INSERT INTO value_snapshots (player_id, value, as_of, value_version) VALUES (?, ?, ?, ?)
       ON CONFLICT(player_id, as_of) DO UPDATE SET value = excluded.value, value_version = excluded.value_version`,
    )
    .bind(playerId, value, asOf, version)
    .run();
}

export async function getMilestonesForPlayer(
  db: D1Database,
  playerId: string,
  sinceISO?: string,
): Promise<Milestone[]> {
  const res = sinceISO
    ? await db
        .prepare("SELECT * FROM milestones WHERE player_id = ? AND achieved_at >= ? ORDER BY achieved_at")
        .bind(playerId, sinceISO)
        .all<Milestone>()
    : await db
        .prepare("SELECT * FROM milestones WHERE player_id = ? ORDER BY achieved_at")
        .bind(playerId)
        .all<Milestone>();
  return res.results ?? [];
}

export async function getPlayerEvents(db: D1Database, playerId: string): Promise<PlayerEvent[]> {
  const res = await db
    .prepare("SELECT * FROM player_events WHERE player_id = ? ORDER BY occurred_at")
    .bind(playerId)
    .all<PlayerEvent>();
  return res.results ?? [];
}

export async function insertMilestone(db: D1Database, m: Milestone): Promise<void> {
  await db
    .prepare(
      `INSERT INTO milestones (id, player_id, kind, label, achieved_at, source) VALUES (?, ?, ?, ?, ?, ?)
       ON CONFLICT(id) DO NOTHING`,
    )
    .bind(m.id, m.player_id, m.kind, m.label, m.achieved_at, m.source)
    .run();
}

/** Distinct player ids that at least one user has called — the cron's working set. */
export async function getClaimedPlayerIds(db: D1Database): Promise<string[]> {
  const res = await db.prepare("SELECT DISTINCT player_id FROM claims").all<{ player_id: string }>();
  return (res.results ?? []).map((r) => r.player_id);
}

export interface InsertClaimInput {
  id: string;
  user_id: string;
  player_id: string;
  slot_used: string;
  cert_number: string;
  value_at_pick: number;
  value_version: string;
  slot_cap: number;
}

export type InsertClaimResult =
  | { status: "ok"; claim: Claim }
  | { status: "exists"; claim: Claim }
  | { status: "cap_reached" };

/**
 * Insert an immutable claim AND capture value_at_pick atomically (sibling `conviction` row).
 * Idempotent vs UNIQUE(user_id, slot_used); enforces the per-user slot cap.
 */
export async function insertClaim(db: D1Database, input: InsertClaimInput): Promise<InsertClaimResult> {
  const existing = await db
    .prepare("SELECT * FROM claims WHERE user_id = ? AND slot_used = ?")
    .bind(input.user_id, input.slot_used)
    .first<Claim>();
  if (existing) return { status: "exists", claim: existing };

  const countRow = await db
    .prepare("SELECT COUNT(*) AS n FROM claims WHERE user_id = ?")
    .bind(input.user_id)
    .first<{ n: number }>();
  if ((countRow?.n ?? 0) >= input.slot_cap) return { status: "cap_reached" };

  const now = ISO();
  // Atomic: the claim and its immutable value_at_pick land together.
  await db.batch([
    db
      .prepare(
        `INSERT INTO claims (id, user_id, player_id, slot_used, claimed_at, cert_number)
         VALUES (?, ?, ?, ?, ?, ?)`,
      )
      .bind(input.id, input.user_id, input.player_id, input.slot_used, now, input.cert_number),
    db
      .prepare(
        `INSERT INTO conviction (claim_id, player_id, value_at_pick, value_version, captured_at)
         VALUES (?, ?, ?, ?, ?)`,
      )
      .bind(input.id, input.player_id, input.value_at_pick, input.value_version, now),
  ]);

  const claim = await db.prepare("SELECT * FROM claims WHERE id = ?").bind(input.id).first<Claim>();
  if (!claim) throw new Error("claim insert failed");
  return { status: "ok", claim };
}

export async function getClaimsForUser(db: D1Database, userId: string): Promise<Claim[]> {
  const res = await db
    .prepare("SELECT * FROM claims WHERE user_id = ? ORDER BY claimed_at")
    .bind(userId)
    .all<Claim>();
  return res.results ?? [];
}

export async function getClaimsForPlayer(db: D1Database, playerId: string): Promise<Claim[]> {
  const res = await db
    .prepare("SELECT * FROM claims WHERE player_id = ?")
    .bind(playerId)
    .all<Claim>();
  return res.results ?? [];
}

export async function getValueAtPick(db: D1Database, claimId: string): Promise<number | null> {
  const row = await db
    .prepare("SELECT value_at_pick FROM conviction WHERE claim_id = ?")
    .bind(claimId)
    .first<{ value_at_pick: number }>();
  return row?.value_at_pick ?? null;
}

/** Assemble the value trajectory for one claim: immutable pick value + current + history. */
async function trajectoryForClaim(db: D1Database, claim: Claim, player: Player): Promise<ConvictionTrajectory> {
  const valueAtPick = (await getValueAtPick(db, claim.id)) ?? player.current_value ?? 0;
  const current = player.current_value;
  const { delta_abs, delta_pct } =
    current == null ? { delta_abs: null, delta_pct: null } : trajectory(valueAtPick, current);
  const history = await getValueHistory(db, claim.player_id);
  return { value_at_pick: valueAtPick, current_value: current, delta_abs, delta_pct, history };
}

/** Build CardViews (claim + player + trajectory + since-pick milestones) for a set of claims. */
export async function cardsForClaims(db: D1Database, claims: Claim[]): Promise<CardView[]> {
  const cards: CardView[] = [];
  for (const claim of claims) {
    const player = await getPlayer(db, claim.player_id);
    if (!player) continue;
    const conviction = await trajectoryForClaim(db, claim, player);
    // "Since pick date" filter — only milestones at/after the claim are the user's to brag about.
    const milestones = await getMilestonesForPlayer(db, claim.player_id, claim.claimed_at);
    cards.push({ claim, player, conviction, milestones });
  }
  return cards;
}

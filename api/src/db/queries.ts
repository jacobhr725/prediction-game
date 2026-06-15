/**
 * Thin typed query layer over D1. Raw SQL (no ORM) keeps the immutability guarantees and
 * the JSON config decode transparent. Every function takes the D1Database binding.
 */

import type {
  CardView,
  Claim,
  Grade,
  GradeConfig,
  Player,
  Tier,
  User,
} from "@draft/shared";

const ISO = () => new Date().toISOString();

export async function getActiveConfig(db: D1Database): Promise<GradeConfig> {
  const row = await db
    .prepare("SELECT config FROM grade_config ORDER BY created_at DESC, version DESC LIMIT 1")
    .first<{ config: string }>();
  if (!row) throw new Error("no grade_config seeded — run migrations");
  return JSON.parse(row.config) as GradeConfig;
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

export async function getPlayersByTier(db: D1Database, tier: Tier): Promise<Player[]> {
  const res = await db
    .prepare("SELECT * FROM players WHERE tier = ? ORDER BY COALESCE(draft_slot, 999), name")
    .bind(tier)
    .all<Player>();
  return res.results ?? [];
}

export async function getPlayer(db: D1Database, playerId: string): Promise<Player | null> {
  return db.prepare("SELECT * FROM players WHERE id = ?").bind(playerId).first<Player>();
}

/** Ensure a (raw) grade row exists for a player. Players start RAW. */
export async function ensureGradeRow(db: D1Database, playerId: string): Promise<Grade> {
  await db
    .prepare(
      `INSERT INTO grades (player_id, state, games_played) VALUES (?, 'raw', 0)
       ON CONFLICT(player_id) DO NOTHING`,
    )
    .bind(playerId)
    .run();
  const grade = await getGrade(db, playerId);
  if (!grade) throw new Error("grade row missing");
  return grade;
}

export async function getGrade(db: D1Database, playerId: string): Promise<Grade | null> {
  return db.prepare("SELECT * FROM grades WHERE player_id = ?").bind(playerId).first<Grade>();
}

export async function writeGrade(
  db: D1Database,
  playerId: string,
  patch: Pick<Grade, "grade" | "band" | "state" | "games_played" | "grade_version"> & {
    last_computed_at: string;
  },
): Promise<Grade> {
  await db
    .prepare(
      `INSERT INTO grades (player_id, grade, band, state, games_played, grade_version, last_computed_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(player_id) DO UPDATE SET
         grade = excluded.grade, band = excluded.band, state = excluded.state,
         games_played = excluded.games_played, grade_version = excluded.grade_version,
         last_computed_at = excluded.last_computed_at`,
    )
    .bind(
      playerId,
      patch.grade,
      patch.band,
      patch.state,
      patch.games_played,
      patch.grade_version,
      patch.last_computed_at,
    )
    .run();
  const grade = await getGrade(db, playerId);
  if (!grade) throw new Error("grade write failed");
  return grade;
}

export interface InsertClaimInput {
  id: string;
  user_id: string;
  player_id: string;
  slot_used: Tier;
  cert_number: string;
}

/**
 * Insert an immutable claim. Idempotent against UNIQUE(user_id, slot_used): if the user
 * already claimed in this tier, returns the existing claim with already_existed=true.
 */
export async function insertClaim(
  db: D1Database,
  input: InsertClaimInput,
): Promise<{ claim: Claim; already_existed: boolean }> {
  const existing = await db
    .prepare("SELECT * FROM claims WHERE user_id = ? AND slot_used = ?")
    .bind(input.user_id, input.slot_used)
    .first<Claim>();
  if (existing) return { claim: existing, already_existed: true };

  await db
    .prepare(
      `INSERT INTO claims (id, user_id, player_id, slot_used, claimed_at, cert_number)
       VALUES (?, ?, ?, ?, ?, ?)`,
    )
    .bind(input.id, input.user_id, input.player_id, input.slot_used, ISO(), input.cert_number)
    .run();
  const claim = await db.prepare("SELECT * FROM claims WHERE id = ?").bind(input.id).first<Claim>();
  if (!claim) throw new Error("claim insert failed");
  return { claim, already_existed: false };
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

/** Build CardViews (claim + player + grade) for a set of claims. */
export async function cardsForClaims(db: D1Database, claims: Claim[]): Promise<CardView[]> {
  const cards: CardView[] = [];
  for (const claim of claims) {
    const player = await getPlayer(db, claim.player_id);
    if (!player) continue;
    const grade = (await getGrade(db, claim.player_id)) ?? (await ensureGradeRow(db, claim.player_id));
    cards.push({ claim, player, grade });
  }
  return cards;
}

export async function listGradedPlayers(db: D1Database): Promise<Array<Player & { grade: Grade }>> {
  const res = await db
    .prepare(
      `SELECT p.*, g.grade as g_grade, g.band as g_band, g.state as g_state,
              g.games_played as g_games, g.grade_version as g_version, g.last_computed_at as g_computed
       FROM players p JOIN grades g ON g.player_id = p.id`,
    )
    .all<Record<string, unknown>>();
  return (res.results ?? []).map((r) => ({
    id: r.id as string,
    name: r.name as string,
    draft_year: r.draft_year as number,
    draft_slot: (r.draft_slot as number | null) ?? null,
    tier: r.tier as Tier,
    team: (r.team as string | null) ?? null,
    headshot: (r.headshot as string | null) ?? null,
    expected_production_baseline: r.expected_production_baseline as number,
    grade: {
      player_id: r.id as string,
      grade: (r.g_grade as number | null) ?? null,
      band: (r.g_band as Grade["band"]) ?? null,
      state: r.g_state as Grade["state"],
      games_played: r.g_games as number,
      grade_version: (r.g_version as string | null) ?? "",
      last_computed_at: (r.g_computed as string | null) ?? null,
    },
  }));
}

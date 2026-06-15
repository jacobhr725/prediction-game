/**
 * DB-row shapes (D1 / SQLite). These mirror the migrations in api/migrations and are
 * the canonical representation of a row as returned by the API. Snake_case is kept to
 * match the SQL columns 1:1 — the API does not rename fields.
 *
 * GUARDRAIL: this package contains TYPES ONLY. No grade logic ever lives here, because
 * @draft/shared is imported by the Expo client and grades must never be computed
 * client-side. The grade engine lives exclusively in api/src/engine.
 */

export type Tier = "lottery" | "first_round" | "second_round";

/** Visual band derived from the numeric grade. */
export type GradeBand = "gem" | "mint" | "solid" | "cold";

/** A grade row is RAW until a player has enough qualifying games, then GRADED. */
export type GradeState = "raw" | "graded";

export type FriendshipStatus = "pending" | "accepted";

export interface User {
  id: string;
  handle: string | null;
  favorite_team: string | null;
  location: string | null;
  created_at: string; // ISO 8601
}

export interface Player {
  id: string;
  name: string;
  draft_year: number;
  /** Real draft pick number, 1-60. Null pre-draft / if undrafted. */
  draft_slot: number | null;
  tier: Tier;
  team: string | null;
  headshot: string | null;
  /**
   * Server-tunable expected composite production for this player's slot/tier.
   * Seeded from grade_config's expectation curve; refreshed when draft_slot updates.
   */
  expected_production_baseline: number;
}

/**
 * A conviction call. IMMUTABLE after insert (DB triggers block UPDATE/DELETE).
 * `slot_used` is the tier bucket the claim was made in — one claim per (user, tier).
 */
export interface Claim {
  id: string;
  user_id: string;
  player_id: string;
  slot_used: Tier;
  claimed_at: string; // ISO 8601, server-set, immutable
  cert_number: string; // base32(ULID-ish) derived from id, immutable
}

export interface Grade {
  player_id: string;
  /** Null while state === "raw". 1.0–10.0 once graded. */
  grade: number | null;
  band: GradeBand | null;
  state: GradeState;
  games_played: number;
  grade_version: string;
  last_computed_at: string | null; // ISO 8601
}

export interface Friendship {
  user_id: string;
  friend_id: string;
  status: FriendshipStatus;
}

/**
 * Founder-owned tunables. Versioned; never hardcoded inline. The engine reads the
 * active row at compute time and stamps its version onto each grade.
 * NOTE: shipped values are FLAGGED PLACEHOLDERS — see PLAN.md clarifications #2,#4,#5,#8.
 */
export interface GradeConfig {
  version: string;
  /** Composite box-score weights. */
  weights: {
    pts: number;
    reb: number;
    ast: number;
    stl: number;
    blk: number;
    tov: number;
  };
  /** Expectation curve: production expected at pick 1 vs pick 60 (monotonic interp). */
  expectation_curve: {
    pick_1: number;
    pick_60: number;
    /** Floor expectation for undrafted / tier-miss players (clarification #2). */
    undrafted_floor: number;
  };
  /** Min qualifying games (with minutes > 0) before RAW → GRADED (clarification #5). */
  qualifying_games: number;
  /** Sensitivity of grade to (actual - expected) delta. */
  delta_sensitivity: number;
  is_placeholder: boolean;
}

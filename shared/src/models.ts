/**
 * DB-row shapes (D1 / SQLite). These mirror the migrations in api/migrations and are
 * the canonical representation of a row as returned by the API. Snake_case is kept to
 * match the SQL columns 1:1 — the API does not rename fields.
 *
 * GUARDRAIL: this package contains TYPES ONLY. No value/grade logic ever lives here,
 * because @draft/shared is imported by the Expo client and a player's value must never be
 * computed client-side. The value engine lives exclusively in api/src/engine.
 */

/** A conviction slot is one of a user's capped, immutable pick buckets ("slot_1".."slot_N"). */
export type ConvictionSlot = string;

/** Default number of conviction slots per user. Founder-tunable via ValueConfig.slot_cap. */
export const CONVICTION_SLOT_CAP = 5;

/** Canonical ordered list of slot ids for a given cap. Single source of valid slot ids. */
export function convictionSlots(cap: number = CONVICTION_SLOT_CAP): ConvictionSlot[] {
  return Array.from({ length: cap }, (_, i) => `slot_${i + 1}`);
}

/** Where a player sits in their career — the pick universe spans all of these. */
export type PlayerKind = "rookie" | "sophomore" | "veteran";

export type MilestoneKind =
  | "all_star"
  | "all_nba"
  | "all_rookie"
  | "roty"
  | "mvp"
  | "stat_leap"
  | "scoring_leader"
  | "triple_double";

/** Awards are curated/seeded; stat-derived milestones are computed by the value engine. */
export type MilestoneSource = "award" | "stat_derived";

/**
 * Current-events that move a player's value (the "market reaction to news").
 * Awards (mvp/all_nba/all_star/champion/scoring_title) apply a PERMANENT premium;
 * signature games (big_game/triple_double) apply a DECAYING spike.
 */
export type PlayerEventKind =
  | "mvp"
  | "all_nba"
  | "all_star"
  | "champion"
  | "scoring_title"
  | "big_game"
  | "triple_double";

export interface PlayerEvent {
  id: string;
  player_id: string;
  kind: PlayerEventKind;
  label: string;
  occurred_at: string; // ISO 8601
}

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
  team: string | null;
  headshot: string | null;
  /** Rookie / sophomore / veteran — the pick universe is any NBA player. */
  kind: PlayerKind;
  position: string | null; // "G" / "F" / "C" — useful as a search facet
  /** NBA seasons of experience. 0 = rookie, null = incoming-draft prospect (not yet in league). */
  experience_years: number | null;
  draft_year: number | null; // null for undrafted veterans
  draft_slot: number | null; // real pick number 1-60; null pre-draft / undrafted
  /**
   * The player's CURRENT computed value composite (the "stock price"). Refreshed by the
   * nightly cron for claimed players only. Null until first computed.
   */
  current_value: number | null;
  value_version: string | null; // which ValueConfig produced current_value
  value_updated_at: string | null; // ISO 8601
}

/**
 * A conviction call. IMMUTABLE after insert (DB triggers block UPDATE/DELETE).
 * `slot_used` is the conviction slot the call occupies — one call per (user, slot).
 */
export interface Claim {
  id: string;
  user_id: string;
  player_id: string;
  slot_used: ConvictionSlot;
  claimed_at: string; // ISO 8601, server-set, immutable
  cert_number: string; // base32(ULID-ish) derived from id, immutable
}

/** A point on a player's value-over-time series — the trajectory you watch appreciate. */
export interface ValueSnapshot {
  player_id: string;
  value: number; // composite at this point in time
  as_of: string; // ISO 8601 — the day this snapshot represents
  value_version: string;
}

/** A discrete achievement. `achieved_at` drives the "since pick date" filter on a card. */
export interface Milestone {
  id: string;
  player_id: string;
  kind: MilestoneKind;
  label: string; // display label, e.g. "2027 All-Star"
  achieved_at: string; // ISO 8601
  source: MilestoneSource;
}

export interface Friendship {
  user_id: string;
  friend_id: string;
  status: FriendshipStatus;
}

/**
 * Founder-owned tunables for the value composite. Versioned; never hardcoded inline.
 * The engine reads the active row at compute time and stamps its version onto each
 * snapshot. NOTE: shipped values are FLAGGED PLACEHOLDERS — tune before launch.
 */
export interface ValueConfig {
  version: string;
  /** Per-game composite weights (same transparent shape the old grade engine used). */
  weights: {
    pts: number;
    reb: number;
    ast: number;
    stl: number;
    blk: number;
    tov: number;
    /** Optional efficiency terms — default to 0 so the formula stays simple. */
    fg_pct?: number;
    fg3_pct?: number;
    min?: number;
  };
  /** Conviction slots per user (default CONVICTION_SLOT_CAP). */
  slot_cap: number;
  /** Leaderboard bonus added per milestone earned since pick (placeholder). */
  trajectory_bonus_per_milestone: number;
  /**
   * Value bump per current-event (the "market reaction"). Awards are permanent; signature
   * games decay over `signature_decay_days`. All placeholder magnitudes — founder game-balance.
   */
  event_premiums: {
    mvp: number;
    all_nba: number;
    all_star: number;
    champion: number;
    scoring_title: number;
    big_game: number;
    triple_double: number;
  };
  /** Decay half-life (days) for signature-game premiums (big_game / triple_double). */
  signature_decay_days: number;
  is_placeholder: boolean;
}

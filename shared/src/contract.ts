/**
 * THE API CONTRACT — the only hard seam between /api and /app.
 * Both workspaces import these shapes. Changing a shape is a coordinated change:
 * update here, rebuild @draft/shared, then both sides typecheck against it.
 */

import type {
  Claim,
  ConvictionSlot,
  Friendship,
  Milestone,
  Player,
  PlayerEvent,
  User,
  ValueSnapshot,
} from "./models";

/** Uniform error envelope for non-2xx responses. */
export interface ApiError {
  error: {
    code: string;
    message: string;
  };
}

/**
 * The value story for one conviction call: what the player was worth the day you picked
 * (immutable), what they're worth now, the delta, and the series behind it (sparkline).
 */
export interface ConvictionTrajectory {
  value_at_pick: number; // immutable snapshot captured at claim time
  current_value: number | null; // latest computed value (null until first compute)
  delta_abs: number | null; // current - at_pick
  delta_pct: number | null; // (current - at_pick) / at_pick * 100, stock-style
  history: ValueSnapshot[]; // oldest → newest, includes the pick-time point
}

/** A claim joined with its player, value trajectory, and post-pick milestones. */
export interface CardView {
  claim: Claim;
  player: Player;
  conviction: ConvictionTrajectory;
  /** Milestones with achieved_at >= claim.claimed_at ("you called it" moments). */
  milestones: Milestone[];
}

/** GET /me — JIT-upserts the user from Clerk claims, returns full profile state. */
export interface GetMeResponse {
  user: User;
  cards: CardView[];
}

/** PATCH /me — onboarding fields. All optional; only provided fields are written. */
export interface PatchMeRequest {
  handle?: string;
  favorite_team?: string;
  location?: string;
}
export interface PatchMeResponse {
  user: User;
}

/** GET /players?query=&cursor= — search/browse the full player universe (paginated). */
export interface GetPlayersResponse {
  query: string | null;
  players: Player[];
  next_cursor: string | null;
}

/** POST /claims — create an immutable call. Idempotent vs UNIQUE(user_id, slot_used). */
export interface PostClaimRequest {
  player_id: string;
  slot_used: ConvictionSlot;
}
export interface PostClaimResponse {
  card: CardView;
  /** true if this exact call already existed (idempotent replay). */
  already_existed: boolean;
}

/** GET /users/:id — public profile + call record. */
export interface GetUserResponse {
  user: User;
  cards: CardView[];
}

export interface LeaderboardEntry {
  rank: number;
  user: Pick<User, "id" | "handle" | "favorite_team">;
  /** Composite leaderboard score (placeholder formula — see is_placeholder_metric). */
  score: number;
  /** Mean % gain across this user's calls (value-now vs value-at-pick). */
  trajectory_pct: number;
  /** Count of milestones earned since the user's pick dates. */
  milestone_count: number;
  /** Surfaces that the scoring formula is a flagged placeholder, for a UI "beta" tag. */
  is_placeholder_metric: boolean;
}
export interface GetLeaderboardResponse {
  entries: LeaderboardEntry[];
}

/** GET /players/:player_id/value — the explainable value-detail view for one player. */
export interface GetPlayerValueResponse {
  player: Player;
  history: ValueSnapshot[];
  milestones: Milestone[];
  /** Current-events that moved this player's value (markers on the chart). */
  events: PlayerEvent[];
  /** Other users who called this player ("who else claimed"). */
  also_claimed_by: Array<Pick<User, "id" | "handle">>;
}

/** POST /friendships */
export interface PostFriendshipRequest {
  friend_id: string;
}
export interface PostFriendshipResponse {
  friendship: Friendship;
}

/** GET /friends */
export interface GetFriendsResponse {
  friends: Array<{ user: User; cards: CardView[] }>;
}

/** Route + method registry — single source of truth for the typed client. */
export const ROUTES = {
  getMe: { method: "GET", path: "/me" },
  patchMe: { method: "PATCH", path: "/me" },
  getPlayers: { method: "GET", path: "/players" },
  postClaim: { method: "POST", path: "/claims" },
  getUser: { method: "GET", path: "/users/:id" },
  getLeaderboard: { method: "GET", path: "/leaderboard" },
  getPlayerValue: { method: "GET", path: "/players/:player_id/value" },
  postFriendship: { method: "POST", path: "/friendships" },
  getFriends: { method: "GET", path: "/friends" },
} as const;

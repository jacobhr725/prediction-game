/**
 * THE API CONTRACT — the only hard seam between /api and /app.
 * Both workspaces import these shapes. Changing a shape is a coordinated change:
 * update here, rebuild @draft/shared, then both sides typecheck against it.
 */

import type {
  Claim,
  Friendship,
  Grade,
  GradeBand,
  Player,
  Tier,
  User,
} from "./models.js";

/** Uniform error envelope for non-2xx responses. */
export interface ApiError {
  error: {
    code: string;
    message: string;
  };
}

/** A claim joined with its player + current grade — the unit a card renders from. */
export interface CardView {
  claim: Claim;
  player: Player;
  grade: Grade;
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

/** GET /players?tier= — claimable board bucketed by tier. */
export interface GetPlayersResponse {
  tier: Tier;
  players: Player[];
}

/** POST /claims — create an immutable claim. Idempotent vs UNIQUE(user_id, slot_used). */
export interface PostClaimRequest {
  player_id: string;
  slot_used: Tier;
}
export interface PostClaimResponse {
  card: CardView;
  /** true if this exact claim already existed (idempotent replay). */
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
  /** Leaderboard metric: sum of grade-above-expectation (clarification #4, placeholder). */
  score: number;
  graded_cards: number;
  best_band: GradeBand | null;
}
export interface GetLeaderboardResponse {
  entries: LeaderboardEntry[];
}

/** GET /grades/:player_id */
export interface GetGradeResponse {
  grade: Grade;
  /** Other users who claimed this player ("who else claimed"). */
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

/** POST /admin/grades — gated seed/override so GRADED + leaderboard are demoable now. */
export interface PostAdminGradeRequest {
  player_id: string;
  /** Either a direct grade override, or synthetic per-game stats to run through the engine. */
  grade?: number;
  games_played?: number;
  synthetic_boxscore?: {
    pts: number;
    reb: number;
    ast: number;
    stl: number;
    blk: number;
    tov: number;
  };
}
export interface PostAdminGradeResponse {
  grade: Grade;
}

/** Route + method registry — single source of truth for the typed client. */
export const ROUTES = {
  getMe: { method: "GET", path: "/me" },
  patchMe: { method: "PATCH", path: "/me" },
  getPlayers: { method: "GET", path: "/players" },
  postClaim: { method: "POST", path: "/claims" },
  getUser: { method: "GET", path: "/users/:id" },
  getLeaderboard: { method: "GET", path: "/leaderboard" },
  getGrade: { method: "GET", path: "/grades/:player_id" },
  postFriendship: { method: "POST", path: "/friendships" },
  getFriends: { method: "GET", path: "/friends" },
  postAdminGrade: { method: "POST", path: "/admin/grades" },
} as const;

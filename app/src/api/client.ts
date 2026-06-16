/**
 * Typed API client — the app's only door to the Worker. Every method returns a
 * @draft/shared contract type, so a contract change surfaces as a typecheck error here.
 *
 * Auth: pass a getToken() (Clerk) — its bearer is attached to every request. In local
 * placeholder mode the Worker ignores the bearer and uses X-Dev-User, so the app works
 * end-to-end without a real Clerk app.
 */
import Constants from "expo-constants";
import type {
  ConvictionSlot,
  GetFriendsResponse,
  GetLeaderboardResponse,
  GetMeResponse,
  GetPlayerValueResponse,
  GetPlayersResponse,
  GetUserResponse,
  PatchMeRequest,
  PatchMeResponse,
  PostClaimRequest,
  PostClaimResponse,
  PostFriendshipResponse,
} from "@draft/shared";

const BASE_URL: string =
  (Constants.expoConfig?.extra?.apiBaseUrl as string) || "http://localhost:8787";

export type TokenGetter = () => Promise<string | null>;

export class ApiError extends Error {
  constructor(public status: number, public code: string, message: string) {
    super(message);
  }
}

export function createApiClient(getToken: TokenGetter, devUser?: string) {
  async function request<T>(method: string, path: string, body?: unknown): Promise<T> {
    const token = await getToken().catch(() => null);
    const headers: Record<string, string> = { "Content-Type": "application/json" };
    if (token) headers.Authorization = `Bearer ${token}`;
    if (devUser) headers["X-Dev-User"] = devUser; // local placeholder identity
    const res = await fetch(`${BASE_URL}${path}`, {
      method,
      headers,
      body: body ? JSON.stringify(body) : undefined,
    });
    const text = await res.text();
    const json = text ? JSON.parse(text) : {};
    if (!res.ok) {
      const e = json?.error ?? { code: "unknown", message: res.statusText };
      throw new ApiError(res.status, e.code, e.message);
    }
    return json as T;
  }

  return {
    getMe: () => request<GetMeResponse>("GET", "/me"),
    patchMe: (b: PatchMeRequest) => request<PatchMeResponse>("PATCH", "/me", b),
    getPlayers: (query?: string, cursor?: string, limit?: number) => {
      const params = new URLSearchParams();
      if (query) params.set("query", query);
      if (cursor) params.set("cursor", cursor);
      if (limit) params.set("limit", String(limit));
      const qs = params.toString();
      return request<GetPlayersResponse>("GET", `/players${qs ? `?${qs}` : ""}`);
    },
    postClaim: (b: { player_id: string; slot_used: ConvictionSlot }) =>
      request<PostClaimResponse>("POST", "/claims", b satisfies PostClaimRequest),
    getUser: (id: string) => request<GetUserResponse>("GET", `/users/${id}`),
    getLeaderboard: () => request<GetLeaderboardResponse>("GET", "/leaderboard"),
    getPlayerValue: (playerId: string) =>
      request<GetPlayerValueResponse>("GET", `/players/${playerId}/value`),
    addFriend: (friend_id: string) =>
      request<PostFriendshipResponse>("POST", "/friendships", { friend_id }),
    getFriends: () => request<GetFriendsResponse>("GET", "/friends"),
  };
}

export type ApiClient = ReturnType<typeof createApiClient>;

/**
 * In-memory mock of the API client (src/api/client.ts) for backend-free local dev.
 *
 * Gated by DEV_USE_MOCK_API in src/devConfig.ts. Every method mirrors a real ApiClient
 * method and returns the same @draft/shared contract types, so screens render realistic
 * value/trajectory data with no Worker running. Claims persist in module state for the
 * session, and each claim's value_at_pick is captured ONCE (the mock's immutability story).
 *
 * This is a DEV-ONLY presentation aid — values/milestones here are hand-authored sample
 * data, NOT real engine output. The real value engine stays server-side.
 */
import type {
  CardView,
  Claim,
  ConvictionSlot,
  ConvictionTrajectory,
  GetFriendsResponse,
  GetLeaderboardResponse,
  GetMeResponse,
  GetPlayerValueResponse,
  GetPlayersResponse,
  GetUserResponse,
  LeaderboardEntry,
  Milestone,
  PatchMeRequest,
  PatchMeResponse,
  Player,
  PlayerKind,
  PostClaimResponse,
  PostFriendshipResponse,
  User,
  ValueSnapshot,
} from "@draft/shared";
import { CONVICTION_SLOT_CAP } from "@draft/shared";
import { ApiError, type ApiClient } from "./client";

const VALUE_VERSION = "v0-mock";
const SLOT_CAP = CONVICTION_SLOT_CAP;

// ── Deterministic jitter (no Math.random so renders are stable) ────────────────
function hash01(seed: string): number {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return ((h >>> 0) % 1000) / 1000;
}
const round1 = (n: number) => Math.round(n * 10) / 10;

// ── Player universe: 2026 rookie board + recognizable vets/sophomores ──────────
const ROOKIE_PROSPECTS: Array<[string, string]> = [
  ["AJ Dybantsa", "BYU"], ["Darryn Peterson", "Kansas"], ["Caleb Wilson", "North Carolina"],
  ["Cam Boozer", "Duke"], ["Darius Acuff Jr.", "Arkansas"], ["Mikel Brown Jr.", "Louisville"],
  ["Kingston Flemings", "Houston"], ["Aday Mara", "Michigan"], ["Keaton Wagler", "Illinois"],
  ["Nate Ament", "Tennessee"], ["Labaron Philon", "Alabama"], ["Brayden Burries", "Arizona"],
  ["Karim Lopez", "NZ Breakers"], ["Hannes Steinbach", "Washington"], ["Yaxel Lendeborg", "Michigan"],
  ["Christian Anderson", "Texas Tech"], ["Cameron Carr", "Baylor"], ["Chris Cenac Jr.", "Houston"],
  ["Morez Johnson", "Michigan"], ["Jayden Quaintance", "Kentucky"], ["Ebuka Okorie", "Stanford"],
  ["Allen Graves", "Santa Clara"], ["Henry Veesaar", "North Carolina"], ["Bennett Stirtz", "Iowa"],
  ["Dailyn Swain", "Texas"], ["Koa Peat", "Arizona"], ["Meleek Thomas", "Arkansas"],
  ["Zuby Ejiofor", "St. John's"], ["Tarris Reed Jr.", "UConn"], ["Isaiah Evans", "Duke"],
  ["Ryan Conwell", "Louisville"], ["Pavle Backo", "Serbia"], ["Alex Karaban", "UConn"],
  ["Jack Kayil", "Germany"], ["Baba Miller", "Cincinnati"], ["Trevon Brazile", "Arkansas"],
  ["Jaden Bradley", "Arizona"], ["Tyler Bilodeau", "UCLA"], ["Richie Saunders", "BYU"],
  ["Quadir Copeland", "NC State"], ["Joshua Jefferson", "Iowa State"], ["Dillon Mitchell", "St. John's"],
  ["Trey Kaufman-Renn", "Purdue"], ["Izaiyah Nelson", "South Florida"], ["Nick Martinelli", "Northwestern"],
  ["Fletcher Loyer", "Purdue"], ["Ja'Kobi Gillespie", "Tennessee"], ["Otega Oweh", "Kentucky"],
  ["Lamar Wilkerson", "Indiana"], ["Keyshawn Hall", "Auburn"], ["Bruce Thornton", "Ohio State"],
  ["Braden Smith", "Purdue"], ["Emanuel Sharpe", "Houston"], ["Aaron Nkrumah", "Tennessee State"],
  ["Seth Trimble", "North Carolina"], ["Ugonna Onyenso", "Virginia"], ["Milos Uzan", "Houston"],
  ["Melvin Council Jr.", "Kansas"], ["Maliq Brown", "Duke"], ["Tobi Lawal", "Virginia Tech"],
];

// Vets + sophomores so "back a player like a stock" works (incl. the founder's example).
const PROS: Array<{ name: string; team: string; kind: PlayerKind; pos: string; value: number }> = [
  { name: "Immanuel Quickley", team: "Toronto Raptors", kind: "veteran", pos: "G", value: 22.4 },
  { name: "Dylan Harper", team: "San Antonio Spurs", kind: "sophomore", pos: "G", value: 18.1 },
  { name: "Victor Wembanyama", team: "San Antonio Spurs", kind: "veteran", pos: "C", value: 41.0 },
  { name: "Cooper Flagg", team: "Dallas Mavericks", kind: "sophomore", pos: "F", value: 26.5 },
  { name: "Shai Gilgeous-Alexander", team: "Oklahoma City Thunder", kind: "veteran", pos: "G", value: 38.2 },
  { name: "Anthony Edwards", team: "Minnesota Timberwolves", kind: "veteran", pos: "G", value: 33.7 },
  { name: "Luka Doncic", team: "Los Angeles Lakers", kind: "veteran", pos: "G", value: 39.5 },
  { name: "Jayson Tatum", team: "Boston Celtics", kind: "veteran", pos: "F", value: 34.1 },
  { name: "Tyrese Haliburton", team: "Indiana Pacers", kind: "veteran", pos: "G", value: 28.9 },
  { name: "Paolo Banchero", team: "Orlando Magic", kind: "veteran", pos: "F", value: 27.6 },
  { name: "Chet Holmgren", team: "Oklahoma City Thunder", kind: "veteran", pos: "C", value: 24.8 },
  { name: "Scoot Henderson", team: "Portland Trail Blazers", kind: "veteran", pos: "G", value: 16.2 },
  { name: "Amen Thompson", team: "Houston Rockets", kind: "veteran", pos: "G", value: 23.4 },
  { name: "Jalen Williams", team: "Oklahoma City Thunder", kind: "veteran", pos: "F", value: 25.1 },
  { name: "Franz Wagner", team: "Orlando Magic", kind: "veteran", pos: "F", value: 26.0 },
  { name: "Alperen Sengun", team: "Houston Rockets", kind: "veteran", pos: "C", value: 27.2 },
  { name: "Evan Mobley", team: "Cleveland Cavaliers", kind: "veteran", pos: "F", value: 24.0 },
  { name: "Cade Cunningham", team: "Detroit Pistons", kind: "veteran", pos: "G", value: 30.4 },
  { name: "Jalen Brunson", team: "New York Knicks", kind: "veteran", pos: "G", value: 31.0 },
  { name: "Devin Booker", team: "Phoenix Suns", kind: "veteran", pos: "G", value: 29.3 },
  { name: "Jaylen Brown", team: "Boston Celtics", kind: "veteran", pos: "G", value: 27.5 },
  { name: "Ja Morant", team: "Memphis Grizzlies", kind: "veteran", pos: "G", value: 28.0 },
  { name: "Trae Young", team: "Atlanta Hawks", kind: "veteran", pos: "G", value: 27.9 },
  { name: "Bam Adebayo", team: "Miami Heat", kind: "veteran", pos: "C", value: 25.4 },
  { name: "Brandon Miller", team: "Charlotte Hornets", kind: "veteran", pos: "F", value: 22.1 },
  { name: "Stephon Castle", team: "San Antonio Spurs", kind: "sophomore", pos: "G", value: 19.8 },
  { name: "Zaccharie Risacher", team: "Atlanta Hawks", kind: "sophomore", pos: "F", value: 17.4 },
  { name: "Reed Sheppard", team: "Houston Rockets", kind: "sophomore", pos: "G", value: 14.6 },
  { name: "Jared McCain", team: "Philadelphia 76ers", kind: "sophomore", pos: "G", value: 18.9 },
  { name: "Zach Edey", team: "Memphis Grizzlies", kind: "sophomore", pos: "C", value: 16.7 },
  { name: "Donovan Clingan", team: "Portland Trail Blazers", kind: "sophomore", pos: "C", value: 15.3 },
  { name: "Bilal Coulibaly", team: "Washington Wizards", kind: "veteran", pos: "F", value: 17.9 },
  { name: "Keyonte George", team: "Utah Jazz", kind: "veteran", pos: "G", value: 18.5 },
  { name: "Jaime Jaquez Jr.", team: "Miami Heat", kind: "veteran", pos: "F", value: 16.1 },
  { name: "Dereck Lively II", team: "Dallas Mavericks", kind: "veteran", pos: "C", value: 15.8 },
  { name: "GG Jackson", team: "Memphis Grizzlies", kind: "veteran", pos: "F", value: 14.2 },
  { name: "Ausar Thompson", team: "Detroit Pistons", kind: "veteran", pos: "F", value: 16.4 },
  { name: "Jalen Duren", team: "Detroit Pistons", kind: "veteran", pos: "C", value: 19.0 },
  { name: "Walker Kessler", team: "Utah Jazz", kind: "veteran", pos: "C", value: 18.3 },
  { name: "Jabari Smith Jr.", team: "Houston Rockets", kind: "veteran", pos: "F", value: 18.7 },
];

// Rookie current value from draft slot (mid-lottery high, late second low) + light jitter.
const tierKindForSlot = (): PlayerKind => "rookie";
const rookieValueForSlot = (slot: number, id: string): number => {
  const t = (slot - 1) / 59; // 0 at pick 1 → 1 at pick 60
  const base = 30 + (6 - 30) * t; // 30 down to 6
  return round1(base + (hash01(id) - 0.5) * 3);
};

const PLAYERS: Player[] = [
  ...ROOKIE_PROSPECTS.map(([name, team], index): Player => {
    const slot = index + 1;
    const id = `p${String(slot).padStart(3, "0")}`;
    return {
      id,
      name,
      team,
      headshot: null,
      kind: tierKindForSlot(),
      position: null,
      draft_year: 2026,
      draft_slot: slot,
      current_value: rookieValueForSlot(slot, id),
      value_version: VALUE_VERSION,
      value_updated_at: "2026-06-14T07:00:00.000Z",
    };
  }),
  ...PROS.map((p, index): Player => ({
    id: `v${String(index + 1).padStart(3, "0")}`,
    name: p.name,
    team: p.team,
    headshot: null,
    kind: p.kind,
    position: p.pos,
    draft_year: null,
    draft_slot: null,
    current_value: p.value,
    value_version: VALUE_VERSION,
    value_updated_at: "2026-06-14T07:00:00.000Z",
  })),
];

const playerById = (id: string): Player => PLAYERS.find((p) => p.id === id) ?? PLAYERS[0];
const playerByName = (name: string): Player =>
  PLAYERS.find((p) => p.name === name) ?? PLAYERS[0];

// ── Value-over-time history (sparkline) ────────────────────────────────────────
const RECENT_MONTHS = [
  "2025-12-01", "2026-01-01", "2026-02-01", "2026-03-01", "2026-04-01", "2026-05-01", "2026-06-01",
];
function historyFor(player: Player, atPick: number, pickDate: string): ValueSnapshot[] {
  const current = player.current_value ?? atPick;
  const points: ValueSnapshot[] = [
    { player_id: player.id, value: atPick, as_of: pickDate, value_version: VALUE_VERSION },
  ];
  RECENT_MONTHS.forEach((as_of, i) => {
    const t = (i + 1) / RECENT_MONTHS.length;
    const jitter = (hash01(player.id + as_of) - 0.5) * 1.5;
    points.push({
      player_id: player.id,
      value: round1(atPick + (current - atPick) * t + jitter),
      as_of,
      value_version: VALUE_VERSION,
    });
  });
  return points;
}
function browseHistoryFor(player: Player): ValueSnapshot[] {
  const current = player.current_value ?? 0;
  return RECENT_MONTHS.map((as_of, i) => {
    const drift = (RECENT_MONTHS.length - 1 - i) * 0.4;
    const jitter = (hash01(player.id + as_of) - 0.5) * 1.2;
    return {
      player_id: player.id,
      value: round1(current - drift + jitter),
      as_of,
      value_version: VALUE_VERSION,
    };
  });
}

// ── Milestones (seeded; pre- and post-pick dates exercise the "since pick" filter) ──
const MILESTONES: Milestone[] = [
  // Immanuel Quickley — called Nov 2024. Pre-pick is hidden, post-pick is shown.
  { id: "m_iq_rook", player_id: playerByName("Immanuel Quickley").id, kind: "all_rookie", label: "2021 All-Rookie", achieved_at: "2021-05-01T00:00:00.000Z", source: "award" },
  { id: "m_iq_star", player_id: playerByName("Immanuel Quickley").id, kind: "all_star", label: "2025 All-Star", achieved_at: "2025-02-16T00:00:00.000Z", source: "award" },
  { id: "m_iq_leap", player_id: playerByName("Immanuel Quickley").id, kind: "stat_leap", label: "+6 PPG leap", achieved_at: "2025-04-01T00:00:00.000Z", source: "stat_derived" },
  // Dylan Harper — sophomore, called June 2025. Post-pick leap shown.
  { id: "m_dh_rook", player_id: playerByName("Dylan Harper").id, kind: "all_rookie", label: "2026 All-Rookie", achieved_at: "2026-05-01T00:00:00.000Z", source: "award" },
  { id: "m_dh_leap", player_id: playerByName("Dylan Harper").id, kind: "stat_leap", label: "+8 PPG leap", achieved_at: "2026-03-01T00:00:00.000Z", source: "stat_derived" },
  // A few others so detail/leaderboard show milestone variety.
  { id: "m_wemby_star", player_id: playerByName("Victor Wembanyama").id, kind: "all_nba", label: "2026 All-NBA", achieved_at: "2026-04-20T00:00:00.000Z", source: "award" },
  { id: "m_sga_mvp", player_id: playerByName("Shai Gilgeous-Alexander").id, kind: "mvp", label: "2025 MVP", achieved_at: "2025-05-01T00:00:00.000Z", source: "award" },
  { id: "m_flagg_rook", player_id: playerByName("Cooper Flagg").id, kind: "all_rookie", label: "2026 All-Rookie", achieved_at: "2026-05-01T00:00:00.000Z", source: "award" },
];
const milestonesForPlayer = (playerId: string): Milestone[] =>
  MILESTONES.filter((m) => m.player_id === playerId);

// ── Users ──────────────────────────────────────────────────────────────────────
const ME: User = {
  id: "dev_user_1",
  handle: "you",
  favorite_team: "Dallas Mavericks",
  location: "Dallas, TX",
  created_at: "2024-10-01T15:00:00.000Z",
};
const OTHER_USERS: User[] = [
  { id: "u_jules", handle: "jules", favorite_team: "Boston Celtics", location: null, created_at: "2024-11-09T15:00:00.000Z" },
  { id: "u_marco", handle: "marco", favorite_team: "Denver Nuggets", location: null, created_at: "2024-12-09T15:00:00.000Z" },
  { id: "u_nia", handle: "nia", favorite_team: "New York Knicks", location: null, created_at: "2025-01-08T15:00:00.000Z" },
  { id: "u_devs", handle: "devs", favorite_team: "Oklahoma City Thunder", location: null, created_at: "2025-02-08T15:00:00.000Z" },
  { id: "u_priya", handle: "priya", favorite_team: "Miami Heat", location: null, created_at: "2025-03-07T15:00:00.000Z" },
];
const userById = (id: string): User =>
  id === ME.id ? ME : OTHER_USERS.find((u) => u.id === id) ?? ME;

// ── Claims + immutable value_at_pick capture ───────────────────────────────────
let certSeq = 4096;
const nextCert = () => `DC-${(certSeq++).toString(32).toUpperCase()}`;

/** value_at_pick captured ONCE per claim id — never recomputed (mock immutability). */
const valueAtPick: Record<string, number> = {};

function seedClaim(
  userId: string,
  player: Player,
  slot: ConvictionSlot,
  claimedAt: string,
  pickValue: number,
): Claim {
  const id = `clm_${userId}_${slot}`;
  valueAtPick[id] = pickValue;
  return { id, user_id: userId, player_id: player.id, slot_used: slot, claimed_at: claimedAt, cert_number: nextCert() };
}

// Dev user: two value calls that paid off (bought low, now higher) + open slots to test claiming.
const myClaims: Claim[] = [
  seedClaim(ME.id, playerByName("Immanuel Quickley"), "slot_1", "2024-11-15T18:30:00.000Z", 14.8),
  seedClaim(ME.id, playerByName("Dylan Harper"), "slot_2", "2025-06-26T18:30:00.000Z", 12.0),
];

// Other users' calls (drive leaderboard + "who else claimed").
const otherClaims: Claim[] = [
  seedClaim("u_jules", playerByName("Victor Wembanyama"), "slot_1", "2024-10-30T18:30:00.000Z", 28.0),
  seedClaim("u_jules", playerByName("Immanuel Quickley"), "slot_2", "2025-01-10T18:30:00.000Z", 17.5),
  seedClaim("u_marco", playerByName("Shai Gilgeous-Alexander"), "slot_1", "2024-10-25T18:30:00.000Z", 30.1),
  seedClaim("u_marco", playerByName("Cooper Flagg"), "slot_2", "2025-06-26T18:30:00.000Z", 19.0),
  seedClaim("u_nia", playerByName("Amen Thompson"), "slot_1", "2024-11-01T18:30:00.000Z", 12.5),
  seedClaim("u_devs", playerByName("Dylan Harper"), "slot_1", "2025-06-26T18:30:00.000Z", 13.2),
  seedClaim("u_priya", playerByName("Stephon Castle"), "slot_1", "2024-12-01T18:30:00.000Z", 11.0),
];
const claimsForUser = (userId: string): Claim[] =>
  userId === ME.id ? myClaims : otherClaims.filter((c) => c.user_id === userId);

function trajectoryFor(claim: Claim): ConvictionTrajectory {
  const player = playerById(claim.player_id);
  const atPick = valueAtPick[claim.id] ?? player.current_value ?? 0;
  const current = player.current_value;
  const delta_abs = current == null ? null : round1(current - atPick);
  const delta_pct = current == null || atPick === 0 ? null : round1(((current - atPick) / atPick) * 100);
  return {
    value_at_pick: atPick,
    current_value: current,
    delta_abs,
    delta_pct,
    history: historyFor(player, atPick, claim.claimed_at),
  };
}
function cardForClaim(claim: Claim): CardView {
  return {
    claim,
    player: playerById(claim.player_id),
    conviction: trajectoryFor(claim),
    // "Since pick date" filter — only milestones at/after the claim are the user's to brag about.
    milestones: milestonesForPlayer(claim.player_id).filter((m) => m.achieved_at >= claim.claimed_at),
  };
}

// Leaderboard: trajectory% + milestone bonus (FLAGGED PLACEHOLDER).
const MILESTONE_BONUS = 5.0;
function leaderboardEntry(user: User, rank: number): LeaderboardEntry {
  const cards = claimsForUser(user.id).map(cardForClaim);
  const pcts = cards.map((c) => c.conviction.delta_pct).filter((v): v is number => v != null);
  const trajectory_pct = pcts.length ? round1(pcts.reduce((a, b) => a + b, 0) / pcts.length) : 0;
  const milestone_count = cards.reduce((sum, c) => sum + c.milestones.length, 0);
  return {
    rank,
    user: { id: user.id, handle: user.handle, favorite_team: user.favorite_team },
    score: round1(trajectory_pct + milestone_count * MILESTONE_BONUS),
    trajectory_pct,
    milestone_count,
    is_placeholder_metric: true,
  };
}

// ── Tiny latency so loading / refresh states are exercisable ───────────────────
const delay = <T,>(value: T, ms = 180): Promise<T> =>
  new Promise((resolve) => setTimeout(() => resolve(value), ms));

const PAGE_SIZE = 20;

export const mockApiClient: ApiClient = {
  getMe: () => delay<GetMeResponse>({ user: ME, cards: myClaims.map(cardForClaim) }),

  patchMe: (b: PatchMeRequest) => {
    if (b.handle !== undefined) ME.handle = b.handle;
    if (b.favorite_team !== undefined) ME.favorite_team = b.favorite_team;
    if (b.location !== undefined) ME.location = b.location;
    return delay<PatchMeResponse>({ user: ME });
  },

  getPlayers: (query?: string, cursor?: string) => {
    const q = (query ?? "").trim().toLowerCase();
    const matched = q
      ? PLAYERS.filter(
          (p) => p.name.toLowerCase().includes(q) || (p.team ?? "").toLowerCase().includes(q),
        )
      : PLAYERS;
    const offset = cursor ? parseInt(cursor, 10) || 0 : 0;
    const page = matched.slice(offset, offset + PAGE_SIZE);
    const nextOffset = offset + PAGE_SIZE;
    return delay<GetPlayersResponse>({
      query: query ?? null,
      players: page,
      next_cursor: nextOffset < matched.length ? String(nextOffset) : null,
    });
  },

  postClaim: (b: { player_id: string; slot_used: ConvictionSlot }) => {
    const existing = myClaims.find((c) => c.slot_used === b.slot_used);
    if (existing) {
      return delay<PostClaimResponse>({ card: cardForClaim(existing), already_existed: true });
    }
    if (myClaims.length >= SLOT_CAP) {
      throw new ApiError(409, "cap_reached", `All ${SLOT_CAP} conviction slots are used.`);
    }
    const player = playerById(b.player_id);
    const id = `clm_${ME.id}_${b.slot_used}`;
    const claim: Claim = {
      id,
      user_id: ME.id,
      player_id: player.id,
      slot_used: b.slot_used,
      claimed_at: new Date().toISOString(),
      cert_number: nextCert(),
    };
    valueAtPick[id] = player.current_value ?? 0; // captured once, immutable
    myClaims.push(claim);
    return delay<PostClaimResponse>({ card: cardForClaim(claim), already_existed: false });
  },

  getUser: (id: string) => {
    const user = userById(id);
    return delay<GetUserResponse>({ user, cards: claimsForUser(user.id).map(cardForClaim) });
  },

  getLeaderboard: () => {
    const ranked = [ME, ...OTHER_USERS]
      .map((u) => leaderboardEntry(u, 0))
      .sort((a, b) => b.score - a.score)
      .map((entry, index) => ({ ...entry, rank: index + 1 }));
    return delay<GetLeaderboardResponse>({ entries: ranked });
  },

  getPlayerValue: (playerId: string) => {
    const player = playerById(playerId);
    const alsoClaimedBy = [...myClaims, ...otherClaims]
      .filter((c) => c.player_id === playerId)
      .map((c) => userById(c.user_id))
      .map((u) => ({ id: u.id, handle: u.handle }));
    return delay<GetPlayerValueResponse>({
      player,
      history: browseHistoryFor(player),
      milestones: milestonesForPlayer(playerId),
      also_claimed_by: alsoClaimedBy,
    });
  },

  addFriend: (friend_id: string) =>
    delay<PostFriendshipResponse>({
      friendship: { user_id: ME.id, friend_id, status: "accepted" },
    }),

  getFriends: () =>
    delay<GetFriendsResponse>({
      friends: OTHER_USERS.slice(0, 3).map((user) => ({
        user,
        cards: claimsForUser(user.id).map(cardForClaim),
      })),
    }),
};

/**
 * Stats source behind an adapter interface. No live 2026 rookie data exists during this
 * build (season tips off in October), so the default "fake" adapter returns deterministic
 * synthetic season averages keyed off the player id. The balldontlie adapter is wired but
 * gated behind STATS_SOURCE="balldontlie" + an API key (clarification #9: confirm coverage).
 */

import type { BoxScore } from "../engine/index.js";
import type { Env } from "../env.js";

export interface SeasonStats {
  player_id: string;
  games_played: number; // qualifying games (minutes > 0)
  avg: BoxScore;
}

export interface StatsAdapter {
  /** Pull season-to-date per-game averages for the given player ids. */
  fetchSeasonStats(playerIds: string[]): Promise<SeasonStats[]>;
}

/** Deterministic pseudo-random in [0,1) from a string — stable across runs (no real RNG). */
function hash01(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return ((h >>> 0) % 100000) / 100000;
}

class FakeStatsAdapter implements StatsAdapter {
  async fetchSeasonStats(playerIds: string[]): Promise<SeasonStats[]> {
    return playerIds.map((id) => {
      const r = (salt: string) => hash01(id + salt);
      const games = Math.round(3 + r("g") * 20); // 3..23 — some below the qualifying threshold
      return {
        player_id: id,
        games_played: games,
        avg: {
          pts: Math.round(r("p") * 24 * 10) / 10,
          reb: Math.round(r("r") * 11 * 10) / 10,
          ast: Math.round(r("a") * 8 * 10) / 10,
          stl: Math.round(r("s") * 2 * 10) / 10,
          blk: Math.round(r("b") * 2 * 10) / 10,
          tov: Math.round(r("t") * 3 * 10) / 10,
        },
      };
    });
  }
}

const BALLDONTLIE_BASE = "https://api.balldontlie.io/v1";

/**
 * NOTE (future task): our player ids are slug-based (e.g. "victor-wembanyama-sa", from the
 * ESPN seed), NOT balldontlie's numeric ids. Before flipping STATS_SOURCE="balldontlie",
 * add an id-mapping (store a balldontlie_id column on players, or resolve by name) — see
 * PLAN clarification #9. The "fake" adapter works with any id, so local dev is unaffected.
 */
class BallDontLieAdapter implements StatsAdapter {
  constructor(private apiKey: string) {}

  // Free tier = 5 req/60s. Batch sequentially with a small gap to stay under the limit.
  async fetchSeasonStats(playerIds: string[]): Promise<SeasonStats[]> {
    const out: SeasonStats[] = [];
    for (const id of playerIds) {
      const res = await fetch(
        `${BALLDONTLIE_BASE}/season_averages?player_ids[]=${encodeURIComponent(id)}`,
        { headers: { Authorization: this.apiKey } },
      );
      if (!res.ok) continue;
      const body = (await res.json()) as { data?: Array<Record<string, number>> };
      const row = body.data?.[0];
      if (!row) continue;
      out.push({
        player_id: id,
        games_played: row.games_played ?? 0,
        avg: {
          pts: row.pts ?? 0,
          reb: row.reb ?? 0,
          ast: row.ast ?? 0,
          stl: row.stl ?? 0,
          blk: row.blk ?? 0,
          tov: row.turnover ?? 0,
        },
      });
      await new Promise((r) => setTimeout(r, 13000)); // ~4.6 req/min, under free-tier 5/60s
    }
    return out;
  }
}

export function makeStatsAdapter(env: Env): StatsAdapter {
  if (env.STATS_SOURCE === "balldontlie" && env.BALLDONTLIE_API_KEY) {
    return new BallDontLieAdapter(env.BALLDONTLIE_API_KEY);
  }
  return new FakeStatsAdapter();
}

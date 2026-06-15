/**
 * Grading service — bridges the pure engine to D1. Shared by the nightly cron and the
 * admin override. Enforces the RAW→GRADED transition: a player stays RAW until they hit the
 * configured qualifying-games threshold (clarification #5).
 */

import type { Grade } from "@draft/shared";
import { gradePlayer, gradeBand, type BoxScore } from "./engine/index.js";
import { getActiveConfig, getPlayer, writeGrade } from "./db/queries.js";
import { makeStatsAdapter } from "./stats/index.js";
import type { Env } from "./env.js";

/** Recompute grades for all players that have a grade row, from the stats adapter. */
export async function recomputeAllGrades(env: Env): Promise<{ updated: number; graded: number }> {
  const db = env.DB;
  const config = await getActiveConfig(db);
  const adapter = makeStatsAdapter(env);

  const idsRes = await db.prepare("SELECT player_id FROM grades").all<{ player_id: string }>();
  const ids = (idsRes.results ?? []).map((r) => r.player_id);
  if (!ids.length) return { updated: 0, graded: 0 };

  const stats = await adapter.fetchSeasonStats(ids);
  const now = new Date().toISOString();
  let updated = 0;
  let graded = 0;

  for (const s of stats) {
    const player = await getPlayer(db, s.player_id);
    if (!player) continue;

    if (s.games_played < config.qualifying_games) {
      // Not enough qualifying games yet — keep RAW, but record games_played progress.
      await writeGrade(db, s.player_id, {
        grade: null,
        band: null,
        state: "raw",
        games_played: s.games_played,
        grade_version: config.version,
        last_computed_at: now,
      });
      updated++;
      continue;
    }

    const result = gradePlayer(player, s.avg, config);
    await writeGrade(db, s.player_id, {
      grade: result.grade,
      band: result.band,
      state: "graded",
      games_played: s.games_played,
      grade_version: result.grade_version,
      last_computed_at: now,
    });
    updated++;
    graded++;
  }

  return { updated, graded };
}

/** Admin override: seed a grade directly, or run a synthetic box score through the engine. */
export async function adminSetGrade(
  env: Env,
  input: {
    player_id: string;
    grade?: number;
    games_played?: number;
    synthetic_boxscore?: BoxScore;
  },
): Promise<Grade> {
  const db = env.DB;
  const config = await getActiveConfig(db);
  const player = await getPlayer(db, input.player_id);
  if (!player) throw new Error("player not found");
  const now = new Date().toISOString();
  const games = input.games_played ?? config.qualifying_games;

  if (typeof input.grade === "number") {
    const g = Math.round(Math.min(10, Math.max(1, input.grade)) * 10) / 10;
    return writeGrade(db, input.player_id, {
      grade: g,
      band: gradeBand(g),
      state: "graded",
      games_played: games,
      grade_version: `${config.version}+admin`,
      last_computed_at: now,
    });
  }

  if (input.synthetic_boxscore) {
    const result = gradePlayer(player, input.synthetic_boxscore, config);
    return writeGrade(db, input.player_id, {
      grade: result.grade,
      band: result.band,
      state: "graded",
      games_played: games,
      grade_version: result.grade_version,
      last_computed_at: now,
    });
  }

  throw new Error("provide either grade or synthetic_boxscore");
}

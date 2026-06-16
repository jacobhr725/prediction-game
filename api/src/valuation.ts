/**
 * Valuation service — bridges the pure value engine to D1. Driven by the nightly cron.
 *
 * Recomputes CURRENT value for CLAIMED players only (a small set, so balldontlie free-tier
 * rate limits are a non-issue), appends a value snapshot, and records any stat-derived
 * milestones. It NEVER touches a claim's value_at_pick — that immutable receipt lives in the
 * `conviction` table and is captured once, at claim time.
 */

import { deriveStatMilestones, eventPremium, valueFromSeasonStats, type EventLike } from "./engine/index.js";
import {
  getActiveValueConfig,
  getClaimedPlayerIds,
  getPlayer,
  getPlayerEvents,
  insertMilestone,
  setPlayerCurrentValue,
  writeValueSnapshot,
} from "./db/queries.js";
import { makeStatsAdapter } from "./stats/index.js";
import type { Env } from "./env.js";

export async function recomputeClaimedValues(
  env: Env,
): Promise<{ updated: number; milestones: number }> {
  const db = env.DB;
  const config = await getActiveValueConfig(db);
  const adapter = makeStatsAdapter(env);

  const ids = await getClaimedPlayerIds(db);
  if (!ids.length) return { updated: 0, milestones: 0 };

  const stats = await adapter.fetchSeasonStats(ids);
  const now = new Date().toISOString();
  const asOfMs = Date.parse(now);
  const day = now.slice(0, 10);
  let updated = 0;
  let milestones = 0;

  for (const s of stats) {
    const player = await getPlayer(db, s.player_id);
    if (!player) continue;

    const previousValue = player.current_value; // captured before the update, for leap detection
    // HYBRID value = production composite + current-event premium (awards permanent, games decay).
    const events = await getPlayerEvents(db, s.player_id);
    const eventLikes: EventLike[] = events.map((e) => ({ kind: e.kind, occurred_at_ms: Date.parse(e.occurred_at) }));
    const value =
      Math.round((valueFromSeasonStats(s.avg, config) + eventPremium(eventLikes, asOfMs, config)) * 10) / 10;

    await setPlayerCurrentValue(db, s.player_id, value, config.version, now);
    await writeValueSnapshot(db, s.player_id, value, config.version, day);
    updated++;

    for (const m of deriveStatMilestones(previousValue, value)) {
      await insertMilestone(db, {
        id: `ms_${s.player_id}_${day}_${m.kind}`,
        player_id: s.player_id,
        kind: m.kind,
        label: m.label,
        achieved_at: now,
        source: "stat_derived",
      });
      milestones++;
    }
  }

  return { updated, milestones };
}

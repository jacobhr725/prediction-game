/**
 * THE VALUE ENGINE — the product core.
 *
 * Pure functions only: no DB, no network, no clock. Everything tunable comes from a
 * ValueConfig argument (founder-owned, versioned). This file is unit-tested against
 * synthetic box scores and must NEVER be imported by the Expo client (guardrail:
 * a player's value is computed server-side only).
 *
 * Pipeline:  per-game box score ──valueFromSeasonStats──▶ current value composite
 *            (value_at_pick, current) ──trajectory──────▶ delta + % (the "stock" gain)
 *            (prev value, current)   ──deriveStatMilestones──▶ stat-leap milestones
 */

import type { MilestoneKind, ValueConfig } from "@draft/shared";

export interface BoxScore {
  pts: number;
  reb: number;
  ast: number;
  stl: number;
  blk: number;
  tov: number;
}

/** Minimum value jump (composite points) between snapshots to count as a "stat leap". */
export const STAT_LEAP_THRESHOLD = 4;

/**
 * Weighted per-game composite — a player's current "value" (the stock price). Transparent:
 * the same founder weights drive every player's value, rookie or 15-year vet.
 */
export function valueFromSeasonStats(box: BoxScore, config: ValueConfig): number {
  const w = config.weights;
  const value =
    box.pts * w.pts +
    box.reb * w.reb +
    box.ast * w.ast +
    box.stl * w.stl +
    box.blk * w.blk +
    box.tov * w.tov;
  return Math.round(value * 10) / 10;
}

export interface Trajectory {
  delta_abs: number;
  /** Stock-style percentage gain vs. the value at pick time. */
  delta_pct: number | null;
}

/** (value_at_pick, current) → the trajectory the user watches appreciate. */
export function trajectory(valueAtPick: number, current: number): Trajectory {
  const delta_abs = Math.round((current - valueAtPick) * 10) / 10;
  const delta_pct =
    valueAtPick === 0 ? null : Math.round(((current - valueAtPick) / valueAtPick) * 1000) / 10;
  return { delta_abs, delta_pct };
}

export interface DerivedMilestone {
  kind: MilestoneKind;
  label: string;
}

/**
 * Detect stat-derived milestones from a value jump between two snapshots. Awards (All-Star,
 * All-NBA, …) are curated separately; this only covers production leaps the engine can see.
 */
export function deriveStatMilestones(
  previousValue: number | null,
  currentValue: number,
): DerivedMilestone[] {
  if (previousValue == null) return [];
  const jump = currentValue - previousValue;
  if (jump >= STAT_LEAP_THRESHOLD) {
    return [{ kind: "stat_leap", label: `+${(Math.round(jump * 10) / 10).toFixed(1)} value leap` }];
  }
  return [];
}

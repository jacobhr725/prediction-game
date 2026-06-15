/**
 * THE GRADE ENGINE — the product core.
 *
 * Pure functions only: no DB, no network, no clock. Everything tunable comes from a
 * GradeConfig argument (founder-owned, versioned). This file is unit-tested against
 * synthetic box scores and must NEVER be imported by the Expo client (guardrail:
 * grades are computed server-side only).
 *
 * Pipeline:  per-game box score ──compositeFromBoxscore──▶ actual production
 *            draft slot/tier     ──expectationForSlot────▶ expected production
 *            (actual, expected)  ──computeGrade──────────▶ grade 1.0–10.0 + band
 */

import type { GradeBand, GradeConfig, Player, Tier } from "@draft/shared";

export interface BoxScore {
  pts: number;
  reb: number;
  ast: number;
  stl: number;
  blk: number;
  tov: number;
}

const TIER_REPRESENTATIVE_SLOT: Record<Tier, number> = {
  lottery: 7, // mid-lottery
  first_round: 20, // mid first round
  second_round: 45, // mid second round
};

const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));

/** Weighted per-game composite. Same weights drive both expectation and actual. */
export function compositeFromBoxscore(box: BoxScore, config: GradeConfig): number {
  const w = config.weights;
  return (
    box.pts * w.pts +
    box.reb * w.reb +
    box.ast * w.ast +
    box.stl * w.stl +
    box.blk * w.blk +
    box.tov * w.tov
  );
}

/**
 * Expected composite production for a player's draft position.
 * Linear interpolation of the founder curve from pick 1 → pick 60. Undrafted players
 * (or a tier-miss with no real slot) fall to the configured floor (clarification #2).
 */
export function expectationForSlot(player: Pick<Player, "draft_slot" | "tier">, config: GradeConfig): number {
  const { pick_1, pick_60, undrafted_floor } = config.expectation_curve;
  const slot = player.draft_slot ?? TIER_REPRESENTATIVE_SLOT[player.tier];
  if (slot == null) return undrafted_floor;
  const t = clamp((slot - 1) / (60 - 1), 0, 1); // 0 at pick 1, 1 at pick 60
  const expected = pick_1 + (pick_60 - pick_1) * t; // monotonic decreasing
  return Math.max(expected, undrafted_floor);
}

export function gradeBand(grade: number): GradeBand {
  if (grade >= 8.5) return "gem";
  if (grade >= 7.0) return "mint";
  if (grade >= 5.0) return "solid";
  return "cold";
}

export interface GradeResult {
  grade: number; // 1.0–10.0
  band: GradeBand;
  grade_version: string;
}

/**
 * Map (actual − expected) to a 1.0–10.0 grade.
 *
 * Meeting your slot's expectation lands at the midpoint (~5.5). Beating it climbs, missing
 * it falls. The consensus-weighting asymmetry is encoded in `expected`: late picks carry a
 * LOW expectation, so real production easily exceeds it — a productive second-rounder
 * outranks a lottery pick that merely meets a high expectation. Boldness is rewarded by the
 * curve, not by a separate fudge factor.
 */
export function computeGrade(actual: number, expected: number, config: GradeConfig): GradeResult {
  const delta = actual - expected;
  const raw = 5.5 + config.delta_sensitivity * delta;
  const grade = Math.round(clamp(raw, 1.0, 10.0) * 10) / 10;
  return { grade, band: gradeBand(grade), grade_version: config.version };
}

/** Convenience: full pipeline from per-game averages + player slot to a grade. */
export function gradePlayer(
  player: Pick<Player, "draft_slot" | "tier">,
  avgBox: BoxScore,
  config: GradeConfig,
): GradeResult {
  const actual = compositeFromBoxscore(avgBox, config);
  const expected = expectationForSlot(player, config);
  return computeGrade(actual, expected, config);
}

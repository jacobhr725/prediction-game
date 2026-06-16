import { describe, it, expect } from "vitest";
import type { ValueConfig } from "@draft/shared";
import {
  deriveStatMilestones,
  eventPremium,
  STAT_LEAP_THRESHOLD,
  trajectory,
  valueFromSeasonStats,
  valueWithEvents,
  type BoxScore,
  type EventLike,
} from "../src/engine/index.js";

const config: ValueConfig = {
  version: "test-v1",
  weights: { pts: 1.0, reb: 1.2, ast: 1.5, stl: 3.0, blk: 3.0, tov: -1.0 },
  slot_cap: 5,
  trajectory_bonus_per_milestone: 5.0,
  event_premiums: {
    mvp: 8,
    all_nba: 5,
    all_star: 3,
    champion: 4,
    scoring_title: 3,
    big_game: 2.5,
    triple_double: 1.5,
  },
  signature_decay_days: 20,
  is_placeholder: true,
};

const DAY = 86_400_000;

describe("valueFromSeasonStats", () => {
  it("applies weights and penalizes turnovers", () => {
    const box: BoxScore = { pts: 20, reb: 5, ast: 4, stl: 1, blk: 1, tov: 3 };
    // 20 + 6 + 6 + 3 + 3 - 3 = 35
    expect(valueFromSeasonStats(box, config)).toBeCloseTo(35);
  });

  it("ranks a productive star above a low-usage bench player", () => {
    const star: BoxScore = { pts: 30, reb: 8, ast: 7, stl: 1.5, blk: 1, tov: 3 };
    const bench: BoxScore = { pts: 4, reb: 2, ast: 1, stl: 0.3, blk: 0.2, tov: 0.8 };
    expect(valueFromSeasonStats(star, config)).toBeGreaterThan(valueFromSeasonStats(bench, config));
  });
});

describe("trajectory (the stock-style gain)", () => {
  it("computes signed delta and percent gain", () => {
    const t = trajectory(20, 30);
    expect(t.delta_abs).toBeCloseTo(10);
    expect(t.delta_pct).toBeCloseTo(50);
  });

  it("returns null percent when value_at_pick is zero", () => {
    expect(trajectory(0, 10).delta_pct).toBeNull();
  });

  it("goes negative when a call loses value", () => {
    const t = trajectory(25, 20);
    expect(t.delta_abs).toBeLessThan(0);
    expect(t.delta_pct as number).toBeLessThan(0);
  });
});

describe("deriveStatMilestones", () => {
  it("flags a stat leap when value jumps past the threshold", () => {
    const ms = deriveStatMilestones(10, 10 + STAT_LEAP_THRESHOLD + 1);
    expect(ms).toHaveLength(1);
    expect(ms[0]?.kind).toBe("stat_leap");
  });

  it("no milestone for a small change or a null baseline (first-ever snapshot)", () => {
    expect(deriveStatMilestones(10, 11)).toHaveLength(0);
    expect(deriveStatMilestones(null, 40)).toHaveLength(0);
  });
});

describe("eventPremium (hybrid: permanent awards + decaying signature games)", () => {
  const at = 100 * DAY; // "now"

  it("applies the full permanent bump for an award", () => {
    const events: EventLike[] = [{ kind: "mvp", occurred_at_ms: 50 * DAY }];
    expect(eventPremium(events, at, config)).toBeCloseTo(8);
  });

  it("decays a signature game toward zero (~half after one half-life)", () => {
    const oneHalfLifeAgo: EventLike[] = [{ kind: "big_game", occurred_at_ms: at - 20 * DAY }];
    expect(eventPremium(oneHalfLifeAgo, at, config)).toBeCloseTo(1.3, 1); // 2.5 * 0.5, rounded to 1dp
    const fresh: EventLike[] = [{ kind: "big_game", occurred_at_ms: at }];
    expect(eventPremium(fresh, at, config)).toBeCloseTo(2.5);
    const old: EventLike[] = [{ kind: "big_game", occurred_at_ms: at - 80 * DAY }];
    expect(eventPremium(old, at, config)).toBeLessThan(0.3); // four half-lives → nearly gone
  });

  it("ignores events that haven't happened yet and sums multiple", () => {
    const events: EventLike[] = [
      { kind: "all_star", occurred_at_ms: 10 * DAY },
      { kind: "champion", occurred_at_ms: 20 * DAY },
      { kind: "mvp", occurred_at_ms: 999 * DAY }, // future → ignored
    ];
    expect(eventPremium(events, at, config)).toBeCloseTo(7); // 3 + 4
  });

  it("valueWithEvents = production + premium", () => {
    const box: BoxScore = { pts: 20, reb: 5, ast: 4, stl: 1, blk: 1, tov: 3 }; // 35
    const events: EventLike[] = [{ kind: "all_nba", occurred_at_ms: 50 * DAY }]; // +5
    expect(valueWithEvents(box, events, at, config)).toBeCloseTo(40);
  });
});

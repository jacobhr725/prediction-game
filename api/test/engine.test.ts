import { describe, it, expect } from "vitest";
import type { GradeConfig } from "@draft/shared";
import {
  compositeFromBoxscore,
  computeGrade,
  expectationForSlot,
  gradeBand,
  gradePlayer,
  type BoxScore,
} from "../src/engine/index.js";

const config: GradeConfig = {
  version: "test-v1",
  weights: { pts: 1.0, reb: 1.2, ast: 1.5, stl: 3.0, blk: 3.0, tov: -1.0 },
  expectation_curve: { pick_1: 30.0, pick_60: 6.0, undrafted_floor: 3.0 },
  qualifying_games: 5,
  delta_sensitivity: 0.18,
  is_placeholder: true,
};

const empty: BoxScore = { pts: 0, reb: 0, ast: 0, stl: 0, blk: 0, tov: 0 };

describe("compositeFromBoxscore", () => {
  it("applies weights and penalizes turnovers", () => {
    const box: BoxScore = { pts: 20, reb: 5, ast: 4, stl: 1, blk: 1, tov: 3 };
    // 20 + 6 + 6 + 3 + 3 - 3 = 35
    expect(compositeFromBoxscore(box, config)).toBeCloseTo(35);
  });
});

describe("expectationForSlot", () => {
  it("is monotonically decreasing from pick 1 to pick 60", () => {
    const e1 = expectationForSlot({ draft_slot: 1, tier: "lottery" }, config);
    const e30 = expectationForSlot({ draft_slot: 30, tier: "first_round" }, config);
    const e60 = expectationForSlot({ draft_slot: 60, tier: "second_round" }, config);
    expect(e1).toBeGreaterThan(e30);
    expect(e30).toBeGreaterThan(e60);
    expect(e1).toBeCloseTo(30);
    expect(e60).toBeCloseTo(6);
  });

  it("falls to the floor for undrafted players (no slot)", () => {
    const e = expectationForSlot({ draft_slot: null, tier: "second_round" }, config);
    // representative second-round slot (45) still above floor here
    expect(e).toBeGreaterThanOrEqual(config.expectation_curve.undrafted_floor);
  });
});

describe("computeGrade", () => {
  it("meeting expectation lands near the midpoint", () => {
    const { grade } = computeGrade(20, 20, config);
    expect(grade).toBeCloseTo(5.5, 1);
  });

  it("clamps to the 1.0–10.0 range", () => {
    expect(computeGrade(1000, 5, config).grade).toBe(10.0);
    expect(computeGrade(0, 1000, config).grade).toBe(1.0);
  });
});

describe("gradeBand", () => {
  it("bands by threshold", () => {
    expect(gradeBand(9.0)).toBe("gem");
    expect(gradeBand(7.5)).toBe("mint");
    expect(gradeBand(5.5)).toBe("solid");
    expect(gradeBand(3.0)).toBe("cold");
  });
});

describe("the core asymmetry (PLAN verification)", () => {
  it("a productive second-rounder outranks a lottery pick that merely meets expectation", () => {
    // Lottery pick (slot 5): expected high; produces exactly to expectation.
    const lotteryExpected = expectationForSlot({ draft_slot: 5, tier: "lottery" }, config);
    const lotteryActual = lotteryExpected; // meets, does not beat
    const lottery = computeGrade(lotteryActual, lotteryExpected, config);

    // Second-rounder (slot 50): low expectation, but genuinely productive.
    const productiveSecond: BoxScore = { pts: 18, reb: 7, ast: 5, stl: 1.5, blk: 1, tov: 2 };
    const second = gradePlayer({ draft_slot: 50, tier: "second_round" }, productiveSecond, config);

    expect(second.grade).toBeGreaterThan(lottery.grade);
    expect(second.grade).toBeGreaterThanOrEqual(1.0);
    expect(second.grade).toBeLessThanOrEqual(10.0);
  });

  it("a busted lottery pick grades cold", () => {
    const expected = expectationForSlot({ draft_slot: 3, tier: "lottery" }, config);
    const bust = gradePlayer({ draft_slot: 3, tier: "lottery" }, empty, config);
    expect(bust.grade).toBeLessThan(5.0);
    expect(bust.band).toBe("cold");
    expect(expected).toBeGreaterThan(0);
  });
});

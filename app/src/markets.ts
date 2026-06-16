/**
 * Markets helpers — turn the player universe into stock-market-style series + groupings.
 *
 * The per-player series is a DEV illustration: a deterministic value-over-time line seeded
 * from the player id, trending to their current value (so the Markets tab is workable on mock
 * data). When the backend is live this should be replaced with real value_snapshots.
 */
import type { Player } from "@draft/shared";

export function hash01(seed: string): number {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return ((h >>> 0) % 100000) / 100000;
}
const round1 = (n: number) => Math.round(n * 10) / 10;

/** A deterministic value-over-time series ending at `current` (some rise, some fall). */
export function valueSeries(seed: string, current: number, n = 24): number[] {
  const start = Math.max(1, current * (0.72 + hash01(seed) * 0.5)); // 0.72×..1.22× of current
  const pts: number[] = [];
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1);
    const base = start + (current - start) * t;
    const noise = (hash01(`${seed}:${i}`) - 0.5) * current * 0.06;
    pts.push(Math.max(0.5, round1(base + noise)));
  }
  pts[n - 1] = round1(current); // land exactly on the current value
  return pts;
}

/** Percent change across a series (first → last). */
export function seriesDeltaPct(series: number[]): number {
  const a = series[0] ?? 0;
  const b = series[series.length - 1] ?? 0;
  return a === 0 ? 0 : round1(((b - a) / a) * 100);
}

/** Element-wise average of several series (for class/team aggregates). */
export function averageSeries(rows: number[][], n = 24): number[] {
  if (!rows.length) return [];
  const out = new Array(n).fill(0);
  for (const r of rows) {
    for (let i = 0; i < n; i++) out[i] += r[i] ?? r[r.length - 1] ?? 0;
  }
  return out.map((v) => round1(v / rows.length));
}

/** Draft-class label from experience: null → incoming, else the entry year. */
export function draftClassLabel(p: Player): string {
  if (p.experience_years == null) return "Incoming ’26";
  const year = 2025 - p.experience_years; // 2025–26 season: exp 0 = 2025 class
  return `’${String(year).slice(2)} Class`;
}

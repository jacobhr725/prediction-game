/**
 * Markets helpers — turn the player universe into stock-market-style series + groupings,
 * with the HYBRID event model baked in (awards = permanent premium, signature games = a
 * decaying spike). This is a DEV illustration over mock data; the backend computes the real
 * thing in api/src/engine (valueWithEvents) + value_snapshots.
 */
import type { Player, PlayerEvent, PlayerEventKind } from "@draft/shared";
import { NBA_PLAYERS } from "./api/players.data";

export function hash01(seed: string): number {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return ((h >>> 0) % 100000) / 100000;
}
const round1 = (n: number) => Math.round(n * 10) / 10;

// ── Current-events (same set the backend seeds) ────────────────────────────────
const RAW_EVENTS: Array<[string, PlayerEventKind, string, string]> = [
  ["Shai Gilgeous-Alexander", "mvp", "2025 MVP", "2025-05-01T00:00:00.000Z"],
  ["Shai Gilgeous-Alexander", "scoring_title", "2025 Scoring Title", "2025-04-15T00:00:00.000Z"],
  ["Nikola Jokic", "mvp", "2024 MVP", "2024-05-01T00:00:00.000Z"],
  ["Giannis Antetokounmpo", "champion", "2021 Champion", "2021-07-20T00:00:00.000Z"],
  ["Giannis Antetokounmpo", "all_nba", "2025 All-NBA", "2025-05-20T00:00:00.000Z"],
  ["Victor Wembanyama", "all_nba", "2026 All-NBA", "2026-04-20T00:00:00.000Z"],
  ["Victor Wembanyama", "big_game", "50-point game", "2026-06-10T00:00:00.000Z"],
  ["Luka Doncic", "big_game", "40-pt triple-double", "2026-06-08T00:00:00.000Z"],
  ["Jayson Tatum", "champion", "2024 Champion", "2024-06-17T00:00:00.000Z"],
  ["Anthony Edwards", "all_star", "2025 All-Star", "2025-02-16T00:00:00.000Z"],
  ["Anthony Edwards", "big_game", "44-point game", "2026-06-12T00:00:00.000Z"],
  ["Tyrese Haliburton", "triple_double", "Triple-double", "2026-06-11T00:00:00.000Z"],
  ["Cade Cunningham", "big_game", "40-point game", "2026-06-09T00:00:00.000Z"],
];
const idByName = new Map(NBA_PLAYERS.map((p) => [p.name, p.id]));
export const MOCK_EVENTS: PlayerEvent[] = RAW_EVENTS.filter(([n]) => idByName.has(n)).map(
  ([name, kind, label, at], i) => ({ id: `ev_${i}`, player_id: idByName.get(name)!, kind, label, occurred_at: at }),
);
const eventsByPlayer = new Map<string, PlayerEvent[]>();
for (const e of MOCK_EVENTS) {
  const list = eventsByPlayer.get(e.player_id);
  if (list) list.push(e);
  else eventsByPlayer.set(e.player_id, [e]);
}
export function eventsForPlayer(playerId: string): PlayerEvent[] {
  return eventsByPlayer.get(playerId) ?? [];
}

// ── The hybrid premium (mirror of api/src/engine eventPremium) ─────────────────
export const EVENT_PREMIUMS: Record<PlayerEventKind, number> = {
  mvp: 8,
  all_nba: 5,
  all_star: 3,
  champion: 4,
  scoring_title: 3,
  big_game: 2.5,
  triple_double: 1.5,
};
const PERMANENT = new Set<PlayerEventKind>(["mvp", "all_nba", "all_star", "champion", "scoring_title"]);
const SIGNATURE_DECAY_DAYS = 21;
const DAY = 86_400_000;
const NOW_MS = Date.parse("2026-06-15T12:00:00.000Z");
const SEASON_START_MS = Date.parse("2025-10-01T00:00:00.000Z");
const POINTS = 60;
export const SEASON_MONTHS = ["Oct", "Nov", "Dec", "Jan", "Feb", "Mar", "Apr", "May", "Jun"];

export function eventPremium(events: PlayerEvent[], asOfMs: number = NOW_MS): number {
  let total = 0;
  for (const e of events) {
    const age = asOfMs - Date.parse(e.occurred_at);
    if (age < 0) continue;
    const base = EVENT_PREMIUMS[e.kind] ?? 0;
    total += PERMANENT.has(e.kind) ? base : base * Math.pow(0.5, age / (SIGNATURE_DECAY_DAYS * DAY));
  }
  return round1(total);
}

/** Permanent + currently-decayed event premium that's part of `current_value` right now. */
export function currentEventPremium(playerId: string): number {
  return eventPremium(eventsForPlayer(playerId), NOW_MS);
}

/**
 * Event-aware season series ending exactly at the player's current value: a production trend
 * plus event contributions evaluated at each timestamp (award step-ups + decaying spikes).
 */
export function marketSeries(player: Player, n = POINTS): number[] {
  const evs = eventsForPlayer(player.id);
  const current = player.current_value ?? 8;
  const prodEnd = Math.max(1, current - eventPremium(evs, NOW_MS));
  const prodStart = Math.max(1, prodEnd * (0.72 + hash01(player.id) * 0.5));
  const out: number[] = [];
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1);
    const tMs = SEASON_START_MS + t * (NOW_MS - SEASON_START_MS);
    const prod = prodStart + (prodEnd - prodStart) * t + (hash01(`${player.id}:${i}`) - 0.5) * current * 0.05;
    out.push(Math.max(0.5, round1(prod + eventPremium(evs, tMs))));
  }
  out[n - 1] = round1(current);
  return out;
}

/** ISO timestamps aligned with marketSeries points (for ValueSnapshot history). */
export function seriesDates(n = POINTS): string[] {
  return Array.from({ length: n }, (_, i) =>
    new Date(SEASON_START_MS + (i / (n - 1)) * (NOW_MS - SEASON_START_MS)).toISOString(),
  );
}

/** In-season event positions for chart markers (older awards are baked into the baseline). */
export function eventMarkers(player: Player, n = POINTS): Array<{ index: number; label: string; kind: PlayerEventKind }> {
  return eventsForPlayer(player.id)
    .filter((e) => Date.parse(e.occurred_at) >= SEASON_START_MS)
    .map((e) => ({
      index: Math.min(n - 1, Math.max(0, Math.round(((Date.parse(e.occurred_at) - SEASON_START_MS) / (NOW_MS - SEASON_START_MS)) * (n - 1)))),
      label: e.label,
      kind: e.kind,
    }));
}

export function seriesDeltaPct(series: number[]): number {
  const a = series[0] ?? 0;
  const b = series[series.length - 1] ?? 0;
  return a === 0 ? 0 : round1(((b - a) / a) * 100);
}

/** Element-wise average of several series (for class/team aggregates). */
export function averageSeries(rows: number[][], n = POINTS): number[] {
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

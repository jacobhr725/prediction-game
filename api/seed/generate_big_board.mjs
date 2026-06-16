// Generates api/seed/big_board.sql for the value/trajectory model.
//
// Players = the full active NBA league (api/seed/nba_roster.json, sourced from ESPN public
// rosters + enriched value composites) PLUS the incoming 2026 draft prospects. Also seeds an
// initial value_snapshot per player and a handful of demo milestones so a fresh DB renders
// trajectories and "since pick" badges immediately.
//
// Run: node api/seed/generate_big_board.mjs
import { readFileSync, writeFileSync } from "node:fs";

const roster = JSON.parse(readFileSync(new URL("./nba_roster.json", import.meta.url), "utf8"));

// Incoming 2026 draft prospects (not yet on an NBA roster). experience_years = NULL.
const PROSPECTS = [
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

const VALUE_VERSION = "v1-placeholder";
const SNAPSHOT_DATE = "2026-06-14";

const esc = (v) => String(v).replace(/'/g, "''");
const sqlStr = (v) => (v == null ? "NULL" : `'${esc(v)}'`);
const sqlNum = (v) => (v == null ? "NULL" : String(v));
const hash01 = (s) => {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return ((h >>> 0) % 1000) / 1000;
};
const round1 = (n) => Math.round(n * 10) / 10;

// Build the unified player set.
const players = [];

for (const p of roster) {
  players.push({
    id: p.id, name: p.name, team: p.team, headshot: null, kind: p.kind,
    position: p.position, experience_years: p.experience_years,
    draft_year: null, draft_slot: null, current_value: p.current_value,
  });
}

const byName = new Map(players.map((p) => [p.name, p]));

PROSPECTS.forEach(([name, team], index) => {
  const slot = index + 1;
  const id = `p${String(slot).padStart(3, "0")}`;
  const t = (slot - 1) / 59;
  const value = round1(30 + (6 - 30) * t + (hash01(id) - 0.5) * 3); // mid-lottery high → late low
  const p = {
    id, name, team, headshot: null, kind: "rookie", position: null,
    experience_years: null, draft_year: 2026, draft_slot: slot, current_value: value,
  };
  players.push(p);
  byName.set(name, p);
});

// Demo milestones (curated awards) — pre/post a plausible pick date to exercise filtering.
const MILES = [
  ["Immanuel Quickley", "all_star", "2025 All-Star", "2025-02-16T00:00:00.000Z", "award"],
  ["Immanuel Quickley", "all_rookie", "2021 All-Rookie", "2021-05-01T00:00:00.000Z", "award"],
  ["Victor Wembanyama", "all_nba", "2026 All-NBA", "2026-04-20T00:00:00.000Z", "award"],
  ["Shai Gilgeous-Alexander", "mvp", "2025 MVP", "2025-05-01T00:00:00.000Z", "award"],
  ["Cooper Flagg", "all_rookie", "2026 All-Rookie", "2026-05-01T00:00:00.000Z", "award"],
  ["Dylan Harper", "all_rookie", "2026 All-Rookie", "2026-05-01T00:00:00.000Z", "award"],
];

// Current-events that move value (hybrid premium). Awards = permanent; big_game/triple_double = decaying.
const EVENTS = [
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

const playerRows = players.map(
  (p) =>
    `('${esc(p.id)}',${sqlStr(p.name)},${sqlStr(p.team)},NULL,'${p.kind}',${sqlStr(p.position)},` +
    `${sqlNum(p.experience_years)},${sqlNum(p.draft_year)},${sqlNum(p.draft_slot)},` +
    `${sqlNum(p.current_value)},'${VALUE_VERSION}','${SNAPSHOT_DATE}T07:00:00.000Z')`,
);

const snapshotRows = players.map(
  (p) => `('${esc(p.id)}',${sqlNum(p.current_value)},'${SNAPSHOT_DATE}','${VALUE_VERSION}')`,
);

const milestoneRows = MILES.filter(([name]) => byName.has(name)).map(([name, kind, label, at, source], i) => {
  const p = byName.get(name);
  return `('seed_ms_${i}','${esc(p.id)}','${kind}',${sqlStr(label)},'${at}','${source}')`;
});

const eventRows = EVENTS.filter(([name]) => byName.has(name)).map(([name, kind, label, at], i) => {
  const p = byName.get(name);
  return `('seed_ev_${i}','${esc(p.id)}','${kind}',${sqlStr(label)},'${at}')`;
});

const sql = `-- big_board.sql — value/trajectory seed (AUTO-GENERATED by generate_big_board.mjs).
-- ${roster.length} active NBA players (ESPN rosters + enriched values) + ${PROSPECTS.length} incoming 2026 prospects.

INSERT OR REPLACE INTO players
  (id, name, team, headshot, kind, position, experience_years, draft_year, draft_slot, current_value, value_version, value_updated_at)
VALUES
${playerRows.join(",\n")};

INSERT OR IGNORE INTO value_snapshots (player_id, value, as_of, value_version) VALUES
${snapshotRows.join(",\n")};

INSERT OR IGNORE INTO milestones (id, player_id, kind, label, achieved_at, source) VALUES
${milestoneRows.join(",\n")};

INSERT OR IGNORE INTO player_events (id, player_id, kind, label, occurred_at) VALUES
${eventRows.join(",\n")};
`;

writeFileSync(new URL("./big_board.sql", import.meta.url), sql);
console.log(
  `wrote big_board.sql: ${players.length} players, ${snapshotRows.length} snapshots, ${milestoneRows.length} milestones, ${eventRows.length} events`,
);

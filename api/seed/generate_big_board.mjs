// Generates api/seed/big_board.sql from a real 2026 top-60 prospect board.
// Source list aligned to NBA Draft Room's 2026 mock + 2nd round pages, updated 2026-06-13.
// Run: node api/seed/generate_big_board.mjs
import { writeFileSync } from "node:fs";

const PROSPECTS = [
  ["AJ Dybantsa", "BYU"],
  ["Darryn Peterson", "Kansas"],
  ["Caleb Wilson", "North Carolina"],
  ["Cam Boozer", "Duke"],
  ["Darius Acuff Jr.", "Arkansas"],
  ["Mikel Brown Jr.", "Louisville"],
  ["Kingston Flemings", "Houston"],
  ["Aday Mara", "Michigan"],
  ["Keaton Wagler", "Illinois"],
  ["Nate Ament", "Tennessee"],
  ["Labaron Philon", "Alabama"],
  ["Brayden Burries", "Arizona"],
  ["Karim Lopez", "NZ Breakers"],
  ["Hannes Steinbach", "Washington"],
  ["Yaxel Lendeborg", "Michigan"],
  ["Christian Anderson", "Texas Tech"],
  ["Cameron Carr", "Baylor"],
  ["Chris Cenac Jr.", "Houston"],
  ["Morez Johnson", "Michigan"],
  ["Jayden Quaintance", "Kentucky"],
  ["Ebuka Okorie", "Stanford"],
  ["Allen Graves", "Santa Clara"],
  ["Henry Veesaar", "North Carolina"],
  ["Bennett Stirtz", "Iowa"],
  ["Dailyn Swain", "Texas"],
  ["Koa Peat", "Arizona"],
  ["Meleek Thomas", "Arkansas"],
  ["Zuby Ejiofor", "St. John's"],
  ["Tarris Reed Jr.", "UConn"],
  ["Isaiah Evans", "Duke"],
  ["Ryan Conwell", "Louisville"],
  ["Pavle Backo", "Serbia"],
  ["Alex Karaban", "UConn"],
  ["Jack Kayil", "Germany"],
  ["Baba Miller", "Cincinnati"],
  ["Trevon Brazile", "Arkansas"],
  ["Jaden Bradley", "Arizona"],
  ["Tyler Bilodeau", "UCLA"],
  ["Richie Saunders", "BYU"],
  ["Quadir Copeland", "NC State"],
  ["Joshua Jefferson", "Iowa State"],
  ["Dillon Mitchell", "St. John's"],
  ["Trey Kaufman-Renn", "Purdue"],
  ["Izaiyah Nelson", "South Florida"],
  ["Nick Martinelli", "Northwestern"],
  ["Fletcher Loyer", "Purdue"],
  ["Ja'Kobi Gillespie", "Tennessee"],
  ["Otega Oweh", "Kentucky"],
  ["Lamar Wilkerson", "Indiana"],
  ["Keyshawn Hall", "Auburn"],
  ["Bruce Thornton", "Ohio State"],
  ["Braden Smith", "Purdue"],
  ["Emanuel Sharpe", "Houston"],
  ["Aaron Nkrumah", "Tennessee State"],
  ["Seth Trimble", "North Carolina"],
  ["Ugonna Onyenso", "Virginia"],
  ["Milos Uzan", "Houston"],
  ["Melvin Council Jr.", "Kansas"],
  ["Maliq Brown", "Duke"],
  ["Tobi Lawal", "Virginia Tech"],
];

const pick1 = 30;
const pick60 = 6;
const floor = 3;

const expected = (slot) => {
  const t = (slot - 1) / 59;
  return Math.max(pick1 + (pick60 - pick1) * t, floor);
};

const tierFor = (slot) => (slot <= 14 ? "lottery" : slot <= 30 ? "first_round" : "second_round");
const esc = (value) => value.replace(/'/g, "''");

const rows = PROSPECTS.map(([name, team], index) => {
  const slot = index + 1;
  const id = `p${String(slot).padStart(3, "0")}`;
  const tier = tierFor(slot);
  const baseline = Math.round(expected(slot) * 100) / 100;
  return `('${id}','${esc(name)}',2026,${slot},'${tier}','${esc(team)}',NULL,${baseline})`;
});

const sql = `-- big_board.sql — 2026 top-60 prospect board.
-- Names and schools/clubs sourced from NBA Draft Room's 2026 mock draft and 2nd round pages,
-- both updated June 13, 2026.
INSERT OR REPLACE INTO players
  (id, name, draft_year, draft_slot, tier, team, headshot, expected_production_baseline)
VALUES
${rows.join(",\n")};

INSERT OR IGNORE INTO grades (player_id, state, games_played)
SELECT id, 'raw', 0 FROM players;
`;

writeFileSync(new URL("./big_board.sql", import.meta.url), sql);
console.log("wrote big_board.sql with 60 real 2026 prospects");

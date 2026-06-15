// Generates api/seed/big_board.sql — a MOCK projected 2026 board (~60 prospects).
// Swap to real picks after the June 23–24 draft (update draft_slot/tier/baseline together).
// Run: node api/seed/generate_big_board.mjs > api/seed/big_board.sql
import { writeFileSync } from "node:fs";

const FIRST = ["Jalen","Marcus","Tre","DJ","Cam","Khalil","Isaiah","Bryce","Dariq","Tyrese",
  "Amari","Kobe","Zion","Jaylen","Devin","Omar","Quincy","Rashawn","Malik","Elijah",
  "Kade","Nico","Brandon","Tariq","Chris","Derrick","Aaron","Julian","Trey","Marquis",
  "Demarcus","Xavier","Jordan","Keon","Asa","Bennett","Cole","Dorian","Emeka","Femi",
  "Gianni","Hassan","Ivan","Jamarion","Kyrie","Lonnie","Mateo","Nash","Obi","Pierce",
  "Rylan","Sage","Tobias","Usher","Vince","Wendell","Yusuf","Zaire","Andre","Boban"];
const LAST = ["Carter","Bell","Hughes","Okafor","Reed","Nwosu","Banks","Cole","Diallo","Frost",
  "Greer","Holt","Ives","Jett","Kane","Lowe","Mott","Nash","Osei","Pryor",
  "Quinn","Rios","Stone","Tate","Underwood","Vance","Webb","Xie","York","Zane",
  "Abara","Brooks","Cruz","Doyle","Ellis","Faulk","Gray","Hale","Imani","Jung",
  "Kemp","Lane","Mensah","Noble","Ortiz","Park","Rowe","Sloan","Tran","Voss",
  "Ward","Xu","Yoon","Ziska","Amaro","Boateng","Conti","Drake","Ewald","Frazier"];

const pick1 = 30, pick60 = 6, floor = 3;
const expected = (slot) => {
  const t = (slot - 1) / (60 - 1);
  return Math.max(pick1 + (pick60 - pick1) * t, floor);
};
const tierFor = (slot) => (slot <= 14 ? "lottery" : slot <= 30 ? "first_round" : "second_round");
const esc = (s) => s.replace(/'/g, "''");

const rows = [];
for (let slot = 1; slot <= 60; slot++) {
  const id = `p${String(slot).padStart(3, "0")}`;
  const name = `${FIRST[slot - 1]} ${LAST[slot - 1]}`;
  const tier = tierFor(slot);
  const baseline = Math.round(expected(slot) * 100) / 100;
  rows.push(
    `('${id}','${esc(name)}',2026,${slot},'${tier}',NULL,NULL,${baseline})`,
  );
}

const sql = `-- big_board.sql — MOCK projected 2026 board (generated). Swap to real picks after June 23.
INSERT OR IGNORE INTO players
  (id, name, draft_year, draft_slot, tier, team, headshot, expected_production_baseline)
VALUES
${rows.join(",\n")};

-- Seed a RAW grade row per prospect (players start RAW until ~5 qualifying games).
INSERT OR IGNORE INTO grades (player_id, state, games_played)
SELECT id, 'raw', 0 FROM players;
`;

writeFileSync(new URL("./big_board.sql", import.meta.url), sql);
console.log("wrote big_board.sql with 60 prospects");

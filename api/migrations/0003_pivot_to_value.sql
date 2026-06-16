-- 0003_pivot_to_value.sql — pivot from rookie box-score GRADING to value/trajectory CONVICTIONS.
--
-- The immutable claim spine is PRESERVED: claims keeps UNIQUE(user_id, slot_used), the
-- UPDATE/DELETE triggers, and the cert. Only slot_used's meaning changes (draft tier →
-- conviction-slot id "slot_1".."slot_N"), so the tier CHECK is dropped via a table rebuild.
-- A sibling `conviction` table holds the immutable value_at_pick captured at claim time.
--
-- Dropped in child→parent order so FK references stay consistent during the rebuild.

DROP TABLE IF EXISTS grades;
DROP TABLE IF EXISTS grade_config;
DROP TABLE IF EXISTS claims;          -- rebuilt below (drops the tier CHECK on slot_used)
DROP TABLE IF EXISTS players;         -- rebuilt below (any-player universe + value columns)

-- Players: any NBA player (rookie → veteran) plus incoming-draft prospects.
CREATE TABLE players (
  id               TEXT PRIMARY KEY,
  name             TEXT NOT NULL,
  team             TEXT,
  headshot         TEXT,
  kind             TEXT NOT NULL DEFAULT 'veteran' CHECK (kind IN ('rookie','sophomore','veteran')),
  position         TEXT,
  experience_years INTEGER,                  -- NBA seasons; NULL = incoming-draft prospect
  draft_year       INTEGER,
  draft_slot       INTEGER,
  current_value    REAL,                      -- latest computed value composite (NULL until first compute)
  value_version    TEXT,
  value_updated_at TEXT
);
CREATE INDEX idx_players_name ON players(name);
CREATE INDEX idx_players_value ON players(current_value DESC);

-- Claims: slot_used is now an opaque conviction-slot id (no tier CHECK). Immutable spine kept.
CREATE TABLE claims (
  id          TEXT PRIMARY KEY,
  user_id     TEXT NOT NULL REFERENCES users(id),
  player_id   TEXT NOT NULL REFERENCES players(id),
  slot_used   TEXT NOT NULL,
  claimed_at  TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  cert_number TEXT NOT NULL UNIQUE,
  UNIQUE (user_id, slot_used)
);
CREATE INDEX idx_claims_player ON claims(player_id);
CREATE INDEX idx_claims_user ON claims(user_id);

-- Picks are permanent and irreversible: block any UPDATE or DELETE at the DB layer.
CREATE TRIGGER claims_no_update
BEFORE UPDATE ON claims
BEGIN
  SELECT RAISE(ABORT, 'claims are immutable');
END;
CREATE TRIGGER claims_no_delete
BEFORE DELETE ON claims
BEGIN
  SELECT RAISE(ABORT, 'claims are immutable');
END;

-- Conviction: the immutable value snapshot captured the moment a claim is made (1:1 with claims).
-- This is the "I bought in at X" receipt; the nightly cron NEVER writes here.
CREATE TABLE conviction (
  claim_id      TEXT PRIMARY KEY REFERENCES claims(id),
  player_id     TEXT NOT NULL REFERENCES players(id),
  value_at_pick REAL NOT NULL,
  value_version TEXT NOT NULL,
  captured_at   TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE TRIGGER conviction_no_update
BEFORE UPDATE ON conviction
BEGIN
  SELECT RAISE(ABORT, 'value_at_pick is immutable');
END;

-- Value-over-time series (the trajectory sparkline). Appended nightly for claimed players.
CREATE TABLE value_snapshots (
  player_id     TEXT NOT NULL REFERENCES players(id),
  value         REAL NOT NULL,
  as_of         TEXT NOT NULL,             -- ISO day this snapshot represents
  value_version TEXT NOT NULL,
  PRIMARY KEY (player_id, as_of)
);
CREATE INDEX idx_value_snapshots_player ON value_snapshots(player_id, as_of);

-- Milestones: curated awards (All-Star/All-NBA…) + engine-derived stat leaps.
CREATE TABLE milestones (
  id          TEXT PRIMARY KEY,
  player_id   TEXT NOT NULL REFERENCES players(id),
  kind        TEXT NOT NULL,
  label       TEXT NOT NULL,
  achieved_at TEXT NOT NULL,               -- drives the "since pick date" filter
  source      TEXT NOT NULL CHECK (source IN ('award','stat_derived'))
);
CREATE INDEX idx_milestones_player ON milestones(player_id, achieved_at);

-- Founder-owned value-composite tunables, versioned (twin of the old grade_config).
CREATE TABLE value_config (
  version    TEXT PRIMARY KEY,
  config     TEXT NOT NULL,                 -- JSON blob (ValueConfig shape)
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);

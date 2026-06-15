-- 0001_init.sql — Draft Conviction core schema (D1 / SQLite)
-- Immutability of claims is a DB-level guarantee, not an app convention.

PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS users (
  id            TEXT PRIMARY KEY,            -- Clerk user id (JIT-upserted)
  handle        TEXT UNIQUE,
  favorite_team TEXT,
  location      TEXT,
  created_at    TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);

CREATE TABLE IF NOT EXISTS players (
  id                           TEXT PRIMARY KEY,
  name                         TEXT NOT NULL,
  draft_year                   INTEGER NOT NULL,
  draft_slot                   INTEGER,                     -- null pre-draft / undrafted
  tier                         TEXT NOT NULL CHECK (tier IN ('lottery','first_round','second_round')),
  team                         TEXT,
  headshot                     TEXT,
  expected_production_baseline REAL NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS idx_players_tier ON players(tier);

CREATE TABLE IF NOT EXISTS claims (
  id          TEXT PRIMARY KEY,
  user_id     TEXT NOT NULL REFERENCES users(id),
  player_id   TEXT NOT NULL REFERENCES players(id),
  slot_used   TEXT NOT NULL CHECK (slot_used IN ('lottery','first_round','second_round')),
  claimed_at  TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  cert_number TEXT NOT NULL UNIQUE,
  -- One conviction call per user per tier bucket. This is the immutability anchor.
  UNIQUE (user_id, slot_used)
);
CREATE INDEX IF NOT EXISTS idx_claims_player ON claims(player_id);
CREATE INDEX IF NOT EXISTS idx_claims_user ON claims(user_id);

-- Picks are permanent and irreversible: block any UPDATE or DELETE at the DB layer.
CREATE TRIGGER IF NOT EXISTS claims_no_update
BEFORE UPDATE ON claims
BEGIN
  SELECT RAISE(ABORT, 'claims are immutable');
END;

CREATE TRIGGER IF NOT EXISTS claims_no_delete
BEFORE DELETE ON claims
BEGIN
  SELECT RAISE(ABORT, 'claims are immutable');
END;

CREATE TABLE IF NOT EXISTS grades (
  player_id       TEXT PRIMARY KEY REFERENCES players(id),
  grade           REAL,                                     -- null while state='raw'
  band            TEXT CHECK (band IN ('gem','mint','solid','cold')),
  state           TEXT NOT NULL DEFAULT 'raw' CHECK (state IN ('raw','graded')),
  games_played    INTEGER NOT NULL DEFAULT 0,
  grade_version   TEXT,
  last_computed_at TEXT
);

CREATE TABLE IF NOT EXISTS friendships (
  user_id   TEXT NOT NULL REFERENCES users(id),
  friend_id TEXT NOT NULL REFERENCES users(id),
  status    TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','accepted')),
  PRIMARY KEY (user_id, friend_id)
);

-- Founder-owned tunables, versioned. The active row = highest created_at.
CREATE TABLE IF NOT EXISTS grade_config (
  version    TEXT PRIMARY KEY,
  config     TEXT NOT NULL,          -- JSON blob (GradeConfig shape)
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);

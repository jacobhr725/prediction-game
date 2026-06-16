-- 0005_player_events.sql — current-events that move a player's value (the hybrid premium).
-- Awards (mvp/all_nba/all_star/champion/scoring_title) apply a permanent premium; signature
-- games (big_game/triple_double) apply a decaying spike. The valuation job reads these and
-- adds eventPremium() on top of the production composite.

CREATE TABLE player_events (
  id          TEXT PRIMARY KEY,
  player_id   TEXT NOT NULL REFERENCES players(id),
  kind        TEXT NOT NULL,
  label       TEXT NOT NULL,
  occurred_at TEXT NOT NULL                -- ISO 8601
);
CREATE INDEX idx_player_events_player ON player_events(player_id, occurred_at);

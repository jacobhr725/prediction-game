-- 0004_seed_value_config.sql — ship a sane default value-composite tunable set.
-- FLAGGED PLACEHOLDER (is_placeholder=true). Founder must review: composite weights,
-- conviction slot cap, and the leaderboard milestone bonus before launch.

INSERT OR IGNORE INTO value_config (version, config) VALUES (
  'v1-placeholder',
  json('{
    "version": "v1-placeholder",
    "weights": { "pts": 1.0, "reb": 1.2, "ast": 1.5, "stl": 3.0, "blk": 3.0, "tov": -1.0 },
    "slot_cap": 5,
    "trajectory_bonus_per_milestone": 5.0,
    "event_premiums": { "mvp": 8.0, "all_nba": 5.0, "all_star": 3.0, "champion": 4.0, "scoring_title": 3.0, "big_game": 2.5, "triple_double": 1.5 },
    "signature_decay_days": 21,
    "is_placeholder": true
  }')
);

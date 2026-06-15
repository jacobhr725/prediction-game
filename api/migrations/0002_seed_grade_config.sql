-- 0002_seed_grade_config.sql — ship a sane default tunable set.
-- FLAGGED PLACEHOLDER (is_placeholder=true). Founder must review: expectation curve +
-- composite weights (#8), qualifying threshold (#5), undrafted floor (#2).

INSERT OR IGNORE INTO grade_config (version, config) VALUES (
  'v1-placeholder',
  json('{
    "version": "v1-placeholder",
    "weights": { "pts": 1.0, "reb": 1.2, "ast": 1.5, "stl": 3.0, "blk": 3.0, "tov": -1.0 },
    "expectation_curve": { "pick_1": 30.0, "pick_60": 6.0, "undrafted_floor": 3.0 },
    "qualifying_games": 5,
    "delta_sensitivity": 0.18,
    "is_placeholder": true
  }')
);

# Draft Conviction

Permanent, immutable rookie-draft **conviction calls**, graded by a server-side engine.
Claim a prospect, lock it in forever, and watch the card flip from **RAW** to **GRADED** once
the season's box scores roll in. The grade engine is the product; everything else presents it.

See [`PLAN.md`](./PLAN.md) for the full product spec and the founder-owned tunables.

## Monorepo (npm workspaces)

```
shared/   @draft/shared — API contract + DB-row types ONLY (no grade logic — guardrail)
api/      Cloudflare Worker (Hono) + grade engine + D1 migrations + nightly cron + vitest
app/      Expo / React Native (Expo Router, Clerk, typed API client, screens)
```

Grades are computed **only** server-side (`api/src/engine`); the engine is never importable by
the app. Claims are immutable at the DB layer (UNIQUE constraint + UPDATE/DELETE triggers).

## Quick start (local, no real credentials needed)

```bash
npm install --legacy-peer-deps      # Expo + Clerk need legacy peer resolution
npm run build:shared                # compile @draft/shared once

# API
npm run api:migrate                 # apply D1 migrations to the local DB
npm run api:seed                    # seed the mock 2026 big board (~60 prospects)
npm run api:dev                     # wrangler dev on http://localhost:8787

# App (separate terminal)
npm run app:start                   # expo start
```

Local mode uses placeholder Clerk keys: the Worker accepts a dev identity via the `X-Dev-User`
header, so the full flow works without a real Clerk app. Swap points are documented in
`app/app.json` (`extra.clerkPublishableKey`) and `api/.dev.vars` (`CLERK_SECRET_KEY`).

## Verify

```bash
npm test                            # grade-engine unit tests (incl. the core asymmetry)
npm run typecheck                   # typecheck all workspaces
```

End-to-end (against `api:dev`):

```bash
B=http://localhost:8787
curl -s -H "X-Dev-User: alice" $B/me                                   # JIT-upsert user
curl -s -H "X-Dev-User: alice" "$B/players?tier=second_round"          # claimable board
curl -s -X POST -H "X-Dev-User: alice" -H "Content-Type: application/json" \
  -d '{"player_id":"p050","slot_used":"second_round"}' $B/claims        # immutable claim
curl -s -X POST -H "X-Admin-Token: local-admin-token" -H "Content-Type: application/json" \
  -d '{"player_id":"p050","synthetic_boxscore":{"pts":18,"reb":7,"ast":5,"stl":1.5,"blk":1,"tov":2},"games_played":8}' \
  $B/admin/grades                                                       # RAW -> GRADED
curl -s -H "X-Dev-User: alice" $B/leaderboard                          # appears on leaderboard
```

Cron: `npm run cron:local` then `curl "http://localhost:8787/__scheduled?cron=0+7+*+*+*"`.

## Founder decisions to confirm (shipped as flagged placeholders)

Tunables live in the `grade_config` table (versioned, not hardcoded). Review before launch:
expectation curve + composite weights, leaderboard formula (sum of grade-above-expectation),
qualifying-games threshold, undrafted/tier-miss floor. See `PLAN.md` clarifications #2,#4,#5,#8.

## Post-draft (June 23–24)

Swap the mock board for real picks: update `players.draft_slot`/`tier` and baselines. Existing
claims stay immutable by construction.

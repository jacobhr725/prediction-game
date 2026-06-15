# Draft Conviction App — Week-1 Build Plan & Work Split

*Shared reference for the two-person sprint. Created June 15, 2026.*
*Stack: Expo / React Native + Cloudflare (D1, Workers, Cron) + Clerk auth.*

---

## Goal

Build as much of v1 as possible, to a high bar, in **one week**. The **grade engine is the product**; everything else is presentation around it. Target: **full v1 scope**, with a protected critical path so we always have something polished to demo.

## Verified facts that shape the plan

- **2026 NBA Draft = June 23–24, 2026** — mid-build-week. Real `draft_slot`/tiers don't exist until June 23 → build against a **mock projected board now**, swap in real picks after the draft (do this together).
- **balldontlie.io**: free tier 5 req/60s; $9.99/mo = 60 req/60s. Fine for a nightly cron over ~60 players if batched. Season tips off late Oct, so **no live grade data exists during this build** (see Clarification #1).
- **Clerk**: `@clerk/expo` `getToken()` on the app + `@clerk/backend` networkless JWT verify on Workers (V8 isolates). Auth seam is solved.

---

## The split: shared spine, then two vertical pillars

We're both full-stack, so splitting frontend/backend would force constant cross-blocking. Instead: **pair ~1 day on the shared spine, then each own a vertical pillar end-to-end** (its own Workers endpoints + Expo screens). The API contract is the only hard seam. The two deepest artifacts — **grade engine** and **hero card** — are on different people so neither bottlenecks the other.

### Day 1 — build together (don't split this)

1. **Repo + tooling**: `git init`, layout `/app` (Expo), `/api` (Workers), `/shared` (TS types both import). `wrangler` project + D1 database created.
2. **D1 schema** (§ Data model below) with immutability as DB-level guarantees:
   - `claims`: `UNIQUE(user_id, slot_used)`; no exposed `UPDATE`/`DELETE`; `claimed_at` + `cert_number` set server-side only.
   - `grades`: `grade` nullable while `state='raw'`; add `grade_version` + `last_computed_at`.
   - `grade_config` table — expectation curve + composite weights (founder-owned tunables, never hardcoded inline).
3. **Workers API skeleton + the API contract** (lock JSON shapes — this is the seam):
   - `GET /me` → JIT-upsert D1 user from Clerk claims; returns profile + claims + grades
   - `PATCH /me` → handle, favorite_team, location (onboarding)
   - `GET /players?tier=` → claimable board bucketed by tier
   - `POST /claims` `{player_id, slot_used}` → immutable claim w/ server cert + timestamp; idempotent against the unique constraint
   - `GET /users/:id`, `GET /leaderboard`, `GET /grades/:player_id`
   - `POST /friendships`, `GET /friends`
   - internal cron handler (not publicly routed)
4. **Clerk both ends**: `@clerk/expo` provider + `getToken()`; `@clerk/backend` verify middleware on every route; JIT user-row upsert on first authenticated call (no webhook for v1).
5. **Expo app shell**: navigation, auth gate, typed API client reading `/shared`.

### Days 2–7 — Pillar A: Grade Engine + Data Spine + grade-facing screens *(the product core)*

- **Mock projected big board seed** (~60 prospects, projected tier + slot) → swap to real picks after June 23.
- **Stats integration** (balldontlie free tier, rate-limit-aware batching).
- **Grade engine**: expectation-by-slot baseline → box-score composite → `grade = f(actual vs expected)`, 1.0–10.0 with tier bands (Gem/Mint/Solid/Cold). **Pure + unit-tested** against synthetic box scores; reads tunables from `grade_config`; stamps `grade_version`.
- **Nightly Cloudflare Cron Trigger**: pull stats → recompute → write D1. Wired now; real grades only once games start. Add an **admin/seed grade override** so GRADED cards + leaderboard are demoable this week.
- **Leaderboard ranking** (define the formula — Clarification #4) + **leaderboard, profile call-record, "who else claimed"** screens.

### Days 2–7 — Pillar B: Claim + Card Experience + social UI *(the visible hero)*

- **Onboarding** multi-slide (sign up, location, favorite team, handle).
- **Claim/draft-board flow**: browse by tier, pick exactly one per tier, explicit irreversible "lock it in" confirm → `POST /claims`.
- **Card showcase (hero)**: spatial/parallax/holo slab. **RAW vs GRADED** visually distinct; grade as focal point; visible cert # + immutable timestamp. **Build RAW first** (most cards live RAW until October), then GRADED. *Use the `frontend-design` + `ui-ux-pro-max` skills.*
- **Share card** image/link for IG/Twitter; static Apple Wallet pass (low priority).
- **Friends/social UI** (consumes Pillar A data) — polling, not realtime.

### Daily 15-min sync
Re-merge `/shared` types, reconcile the API contract. **June 23–24: do the real-pick swap together** (update slots/tiers/baselines from actual draft).

---

## Data model (D1 / SQLite — starting point)

- **users**: id, handle, favorite_team, location?, created_at
- **players**: id, name, draft_year, draft_slot, tier (lottery/first_round/second_round), team, headshot, expected_production_baseline
- **claims**: id, user_id, player_id, slot_used, claimed_at (immutable), cert_number (immutable). `UNIQUE(user_id, slot_used)`. Immutable after insert.
- **grades**: player_id, grade (nullable while RAW), state (raw/graded), games_played, grade_version, last_computed_at
- **friendships**: user_id, friend_id, status
- **grade_config**: expectation curve + composite weights (versioned)

---

## Clarifications to resolve early (build-blocking)

1. **No live grade data until late October** — the "watch it get graded" loop can't run on real data this week. Build engine + cron now, add **admin/simulated grades** to demo GRADED state + leaderboard. Don't discover this on day 6.
2. **Pre-draft tiering rule** — a claim is on the *player*; `slot_used` records the *tier bucket claimed in*. After the draft, real `draft_slot` updates the expectation baseline but the claim + tier stay immutable. **Decide:** what if a prospect goes undrafted or lands in a different tier than projected? (Suggested: claim stands; expectation falls to a defined floor.)
3. **Cert number scheme** — D1 is single-writer; draft night is a write spike. Avoid a global counter row (contention hotspot). Use a **collision-free derived cert** (ULID / short base32 of claim id) — unique, immutable, no contention.
4. **Leaderboard formula is undefined** — "best calls weighted toward bold late picks" needs one concrete metric (avg grade vs best single grade vs sum of grade-above-expectation). The expectation mechanism already encodes boldness — pick one, write it down.
5. **Qualifying-game definition** — "5 games played": games *active* or games with minutes logged? Affects RAW→GRADED timing + composite denominator. Decide DNP/low-minute handling in the rolling window.
6. **Grade reproducibility** — tunables in `grade_config`, stamp `grade_version` per grade, so the founder can tune without code changes and past grades stay explainable.
7. **Polling cadence** — no realtime in v1; pick a refresh interval (e.g. on focus + pull-to-refresh + 60s).
8. **Starting tunable values** — ship a sane default: smooth pick-1→60 expectation curve; composite e.g. `pts + 1.2*reb + 1.5*ast + 3*stl + 3*blk − 1*tov`. Flag clearly as placeholder to tune.
9. **Data source confirmation** — confirm balldontlie exposes 2026 rookie per-game stats before committing; `$9.99/mo` is the easy upgrade.

> Founder-owned (do not let default silently): the **expectation curve** + **composite weights** (#8), the **leaderboard formula** (#4), the **qualifying threshold** (#5). These are the game balance.

---

## Guardrails (never violate)

- **No real money, no marketplace, no trading.** Grades/cards have zero monetary value.
- **No coins / virtual currency / packs / random pulls.** Pure conviction.
- **Picks are permanent and irreversible.** Claim timestamp is immutable; misses stay on the record.
- **Never compute grades on the client.** Grades come only from the Workers API / cron.

---

## If behind, cut in this order (protect the critical path)

1. Apple Wallet pass → 2. Share card → 3. Friends/social graph → 4. Leaderboard → 5. GRADED visual polish (keep RAW).

**Never cut:** onboarding → claim w/ immutable lock → hero card (RAW) → grade engine + cron wired.

---

## Verification (end-to-end)

- **Engine**: unit test asserts a productive second-rounder outranks a meeting-expectation lottery pick (the consensus-weighting asymmetry) and grades stay in 1.0–10.0.
- **Claim immutability**: second `POST /claims` for the same `(user_id, slot_used)` is rejected; cert + timestamp unchanged.
- **Auth seam**: app `getToken()` → Worker verifies → JIT user row created once.
- **Full flow on simulator**: sign up → onboard → claim 3 → 3 RAW cards → admin-seed a grade → card flips GRADED → appears on leaderboard.
- **Cron**: invoke locally (`wrangler` scheduled) against seeded stats; confirm grades written with `grade_version` + `last_computed_at`.
- **Draft-night swap (June 23–24)**: real picks update slots/tiers/baselines; existing claims remain immutable.

---

## Suggested build sequence (maps to the split)

1. *(Together)* D1 schema + Workers API skeleton + Clerk auth + Expo shell + onboarding.
2. *(B)* Mock board seed + claim flow with immutable locks. *(A)* Engine skeleton + `grade_config` + unit tests.
3. *(B)* Card showcase RAW state. *(A)* Stats pull + nightly job + admin grade override.
4. *(A)* GRADED state + grade display + leaderboard. *(B)* Profile + social UI.
5. *(B)* Share card. *(A)* Real-pick swap after June 23.
6. Static Wallet pass (if time).

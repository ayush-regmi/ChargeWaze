# ChargeWaze — Development Roadmap

Status: **MVP code complete (Phases 1–6); Phase 7 (brand, theme and page polish) rounds 1 and 2 merged, round-2 close-out (P7-F20) in review; production live; real-car checks pending; public demo account live (M-18)** · Last updated: 2026-12-05

Delivery plan for ChargeWaze. Estimates assume part-time development with Claude Code / Cursor and real testing. They are planning estimates, not deadlines.

## 0. Immediate actions (do these first, in order)

1. **Verify Smartcar V3 end-to-end against the real 2026 Toyota bZ.** Confirm which signals the manufacturer actually exposes, make one real authorized read, and persist one normalized record. If V3 doesn't deliver what the PRD assumes, the rest of the plan needs to change before Phase 1 starts.
2. **Finalize the starter spec.** Done: `CLAUDE.md`, the five `docs/*.md` files, and the ADRs are on `main`.
3. **Build vertical slice 1** (Phase 1 ends here): a user can sign in, navigate the app, and call an authenticated FastAPI endpoint.
4. **Build vertical slice 2** (Phase 2 ends here): the Toyota is connected, telemetry flows via webhooks, and the Dashboard shows real battery state.
5. **Map routing before charging-aware routing.** Get plain Mapbox directions and station search working before adding the optimizer.

Do not start ML training, complex animations, or a React Native app until the core planner is working.

## 1. Phases

Each phase ends when its **completion criteria** are satisfied. "Done" means tests run and pass, not "it rendered once".

### Phase 1 — Foundation (Weeks 1–2) — complete

Status: done. Merged in [PR #1](https://github.com/ayush-regmi/ChargeWaze/pull/1) with CI green on `main`; verified against hosted Supabase on 2026-11-12. A follow-up migration enables Row Level Security (no policies) on every `public` table, so Supabase's Data API cannot read ChargeWaze tables with the publishable key. FastAPI connects as the table owner and is unaffected.

**Scope**

- Monorepo tooling: **npm workspaces + Turborepo** in `apps/`/`packages/`; Python project under `services/api/` using **`uv`** (install with `brew install uv` on macOS). See [`adr/0005-npm-turborepo-uv-tooling.md`](adr/0005-npm-turborepo-uv-tooling.md).
- Next.js app shell with Tailwind, shadcn/ui, and layout chrome for Dashboard, Trip Planner, Charging, My Garage, Analytics, Profile.
- FastAPI app with health check, CORS config, Supabase JWT verification, and the `auth` and `users` modules.
- Supabase project created; `profiles` and `user_preferences` tables managed via Alembic.
- First `GET /api/v1/me` wired end-to-end.
- Local dev scripts, per-app `.env.example` templates consumed, committed `.env` prohibited.
- CI (GitHub Actions): lint, type-check, pytest, Vitest, Alembic up/down round-trip, Playwright smoke on the auth flow.

**Completion criteria**

- A user can register, sign in, see `GET /api/v1/me` data on the Profile page, and sign out.
- CI green on main.

### Phase 2 — Vehicle integration (Weeks 3–4)

Status: code complete (F0–F7 merged; F8 adds the Playwright Garage → Dashboard test). Still open before this phase is done: the real-car checks for the first three completion criteria, and measuring the Toyota's event cadence for the freshness threshold (risk table, §5). Tracked in [`phase2_plan.md`](phase2_plan.md) F8.

**Scope**

- `integrations/smartcar` adapter: V3 application token, Connect authorization URL (`response_type=none`), connections listing, webhook subscription, signature verification.
- `vehicles` module and tables (`vehicles`, `vehicle_specs`, `vehicle_telemetry`).
- Endpoints: `POST /api/v1/vehicles/connect`, `GET /api/v1/vehicles`, `GET /api/v1/vehicles/{id}`, `GET /api/v1/vehicles/{id}/state`, `DELETE /api/v1/vehicles/{id}`, `POST /api/v1/webhooks/smartcar`.
- Webhook ingestor: signature verification, deduplication by `source_event_id`, out-of-order handling, cached `latest_state`.
- Local HTTPS tunnel for webhook development.
- Frontend: Add Vehicle flow in Garage; Dashboard reads `GET /api/v1/vehicles/{id}/state` and renders SoC, range, odometer, charging status with freshness markers.
- Fixtures: canonical Smartcar responses and a signed webhook payload in [`fixtures/smartcar/`](../fixtures/smartcar/).

**Completion criteria**

- The real 2026 Toyota's supported data appears on the Dashboard with timestamps.
- Dashboard values survive a page reload (served from cached `latest_state`, not a live Smartcar call).
- Disconnecting the vehicle removes it from Garage and stops accepting new telemetry.
- Unit + integration tests cover: signature-invalid webhook (rejected), duplicate event (idempotent), out-of-order event (latest state is the max `recorded_at`), stale data flag.

### Phase 3 — Maps and chargers (Weeks 5–6)

**Scope**

- `integrations/mapbox` adapter: Geocoding, Search Box autocomplete, Directions.
- `integrations/stations` adapter: AFDC for the US and Canada (Canadian data comes from NRCan through AFDC with `country=all`; verified in F0, see [`maps-stations-notes.md`](maps-stations-notes.md)).
- `GET /api/v1/stations` endpoint.
- Frontend: Mapbox GL JS map in Trip Planner and Charging Stations pages; autocomplete origin/destination; station layer with connector/network/power filters defaulted to the active vehicle's compatible connectors.
- Caching of station fetches into `charging_stations` with `provider` + `external_id` uniqueness.

**Completion criteria**

- A user can search a destination, see one or more driving routes on the map, and see compatible charging stations near each route.
- Cross-border test trip (Frederick, MD → Toronto, ON) returns stations on both sides of the border, confirming the Canadian provider choice works.
- No Mapbox secret token reaches the browser bundle.

### Phase 4 — Charging-aware trip planner (Weeks 7–9)

Status: **code complete; awaiting manual checks (M-07, M-10)**. F1–F7 merged (#27, #28, #32, #33, #38, #40, #43, #47); close-out evidence is in [`phase4_plan.md`](phase4_plan.md) §6 and F9. Three of the four completion criteria have automated evidence: hand-checked trips (§5 numbers asserted by the F2/F3/F4 tests, re-derived by hand on 2026-11-19), the starting-SoC prompt (F4 endpoint tests, F6 Vitest and Playwright), and every PRD §9 case mapped to a passing test. The first criterion's "real long-distance routes" half still needs the real-key Frederick → Toronto plan ([M-10](manual-test-log.md#m-10--real-key-frederick--toronto-plan-p4-f9)); the saved-trips pages need a visual check ([M-07](manual-test-log.md#m-07--saved-trips-pages-p4-f7)). P4-F8 (per-vehicle baseline) is a follow-up and not part of this phase's criteria.

**Latency (~500 mi trip, fixtures, 2026-11-19).** Frederick, MD → Toronto, ON: 748.1 km (465 mi), Mapbox and AFDC served from the committed fixtures, local Postgres, Apple M3 Pro. Measured with `uv run pytest "tests/routing/test_plan_endpoint.py::test_frederick_toronto_plans_stores_and_matches_get_trip" -s` (five runs) and the optimizer alone on the same 121 candidates (20 runs per starting SoC):

| Measure | Result |
|---|---|
| Whole `POST /api/v1/routes/plan` request (3 stops) | 241–272 ms (median 243 ms) |
| Stations stage (along-route search + ~120 upserts) | 139–164 ms |
| Optimizer stage | 22–25 ms |
| Directions stage (fixture) / persist stage | ~1 ms / 6–9 ms |
| Optimizer alone, start 0.30 / 0.50 / 0.90 / 1.00 | median 26.7 / 24.8 / 21.5 / 21.9 ms (max 71 ms) |

With real providers, Mapbox Directions and the paged AFDC along-route search add network time on top; the real-key run (M-10) records that number.

**Scope**

- `energy` module: deterministic baseline energy model using `vehicle_specs.usable_capacity_kwh`, a configurable kWh/mi baseline, and the piecewise `charging_curve`.
- `routing` module: feasibility check, charging-stop enumeration (bounded), per-stop charging-time estimate, plan ranking by total time.
- `POST /api/v1/routes/plan`, `GET /api/v1/trips`, `GET /api/v1/trips/{id}`; persistence in `planned_trips` and `planned_stops`.
- Explicit infeasibility responses with reason codes.
- Frontend: planner renders the route polyline, charging stops with arrival/departure SoC, charging time per stop, total trip time, and a prominent infeasibility state.
- Full acceptance test matrix from [`product-requirements.md`](product-requirements.md#9-acceptance-test-matrix).

**Completion criteria**

- The planner inserts charging stops on real long-distance routes and matches hand-checked feasibility on at least three sample trips.
- `starting_soc_override` is required when telemetry is stale; the UI prompts for it.
- Latency measured and recorded for a ~500 mi trip.
- Every acceptance test case has a passing automated test.

### Phase 5 — History and analytics (Weeks 10–11)

Status: **code complete; awaiting the real-car check (M-11)**. F0–F8 merged (#34, #39, #48, #51, #53, #56, #57, #58, #68). Close-out evidence is in [`phase5_plan.md`](phase5_plan.md) §6 and F8. Two of the three completion criteria have automated evidence: analytics error without silently mixing simulated data (F5 API tests, F6 Vitest and Playwright), and CSV = UI (F5 CSV = JSON, F6 Playwright download). The first criterion has automated evidence that signed webhooks alone produce legs, matches and backtests (`test_phase5_closeout.py`), but "a handful of *real* trips" needs [M-11](manual-test-log.md#m-11--real-drives-produce-observed-legs-p5-f8), which needs the cadence from M-02 first. The measured cadence and the high/medium/low mix go in the risk table (§5) after M-11. A backlog of readings that arrives after a newer reading is now built whole by the per-webhook inference, with no `full` recompute needed (P5-F3 follow-up).

**Scope**

- `observed_trips` ingestion: SoC-inferred trips from telemetry gaps, with a manual-confirmation path for anything low-quality.
- `prediction_results` populated by matching plans to observations.
- `GET /api/v1/analytics/consumption` and the Analytics page: trends by day/week/month, estimated vs observed energy, per-trip quality flags, CSV export.
- Charts in the frontend using whatever chart library is lightest (decide during the phase).
- Clear separation between observed real trips and simulated demo trips.

**Completion criteria**

- At least a handful of real trips produce `observed_trips` rows without manual intervention.
- Analytics shows prediction vs observation error without silently mixing simulated data.
- CSV export reproduces the data visible in the UI.

### Phase 6 — Production and portfolio (Week 12)

Status: **code complete; public demo account live on production (M-18, 2026-12-02)**. The demo is now an account in the production deployment, not a second deployment ([ADR 0012](adr/0012-demo-account-in-production.md)). P6-F1 to P6-F5 merged (#46, #73, #55, #67, #69); P6-F6 adds the README, architecture diagram, screenshots ([`images/`](images/)) and [`demo-script.md`](demo-script.md). The project was renamed to ChargeWaze on the new domain ([ADR 0011](adr/0011-rename-to-chargewaze.md)).

- **Second completion criterion (smoke tests in production): met.** Production is live at `https://chargewaze.vercel.app`; the deploy run and the smoke run were green on 2026-11-21 ([M-14](manual-test-log.md#m-14--production-setup-and-first-deploy-p6-f3-p6-f4)). M-14 still lists connecting the car and setting up alerts.
- **First completion criterion (a recruiter runs the demo without a car): met.** **Explore the demo** on `https://chargewaze.vercel.app/sign-in` opens the seeded demo account; checked on production on 2026-12-02 ([M-18](manual-test-log.md#m-18--public-demo-account-on-production-p6-f2-adr-0012)).

**Scope**

- Deploy Next.js on Vercel, FastAPI on Render or Fly.io, Supabase for DB/auth.
- Sentry wired into both apps.
- Public demo mode toggle: seeded users, vehicles, trips, telemetry — all `is_simulated = true`. Private live mode gated behind a configured allowlist.
- Monitoring / alerting basics: error rate, webhook success rate, planner latency.
- Documented demo script (what the recruiter sees and clicks).
- README polish, architecture diagram, and screenshots.
- Verify account deletion and data-retention paths.

**Completion criteria**

- A recruiter can visit the public URL, run the demo flow, and understand the architecture without needing to connect a real vehicle.
- All smoke tests pass in production.

### Phase 7 — Brand, theme and page polish (post-MVP)

Status: **round 1 merged and deployed 2026-12-04; round 2 merged 2026-12-05, close-out P7-F20 in review; P7-D6 waits on M-02**. Source: the ChargeWaze **Backlog** board in Notion (13 items in round 1; round 2 took the open to-dos on 16 pages, including outside UX reviews). Plan, decisions and status board: [`phase7_plan.md`](phase7_plan.md).

**Shipped, round 1 (2026-12-03 → 12-04)**

- Design foundation: brand palette (purple brand, green live/good, red destructive), light theme by default with an in-app light/dark/system picker, faint-grid background, new site icon, Mapbox Standard map that follows the theme ([ADR 0014](adr/0014-brand-palette-and-light-default-theme.md)) — [#92](https://github.com/ayush-regmi/ChargeWaze/pull/92).
- Trip inference for sparse, per-signal-stamped Toyota telemetry, so Analytics shows real drives ([ADR 0015](adr/0015-trip-inference-for-sparse-skewed-telemetry.md)) — [#93](https://github.com/ayush-regmi/ChargeWaze/pull/93).
- Trip planner: sticky map beside the list, green start, purple saved trips, readable warnings, Google/Apple Maps buttons — [#94](https://github.com/ayush-regmi/ChargeWaze/pull/94).
- Charging: same map layout, default filters (DC fast, 150 kW+, 10 mi on top of the car's connectors) — [#95](https://github.com/ayush-regmi/ChargeWaze/pull/95), E2E flake fix [#103](https://github.com/ayush-regmi/ChargeWaze/pull/103).
- Dashboard and Garage: car illustration, freshness badge, Refresh that stays in place, cable-connected and charging-detail readings, Garage chips with values — [#96](https://github.com/ayush-regmi/ChargeWaze/pull/96), specs note [#105](https://github.com/ayush-regmi/ChargeWaze/pull/105).
- Sign-in / sign-up: two columns with a Charging screenshot, **Explore the demo** under the form — [#99](https://github.com/ayush-regmi/ChargeWaze/pull/99).
- Profile: editable display name (`PATCH /api/v1/me`), theme picker, Sign out and Delete account in red — [#100](https://github.com/ayush-regmi/ChargeWaze/pull/100), `GET /me` race fix [#104](https://github.com/ayush-regmi/ChargeWaze/pull/104).
- Landing page at `/` with Planner / Charging / Analytics screenshots — [#101](https://github.com/ayush-regmi/ChargeWaze/pull/101).
- Demo data: ChargeWaze signal codes, cable/charging-detail readings, a second demo car (Tesla Model Y) — [#102](https://github.com/ayush-regmi/ChargeWaze/pull/102).
- Close-out: this section, [`phase7_plan.md`](phase7_plan.md) in the repo, light-theme screenshots in [`images/`](images/) (P7-F9, [#107](https://github.com/ayush-regmi/ChargeWaze/pull/107)).
- Between rounds: landing tabs and phone-sized auth screenshots [#108](https://github.com/ayush-regmi/ChargeWaze/pull/108); the Tesla Model Y became the demo's primary car [#109](https://github.com/ayush-regmi/ChargeWaze/pull/109).

**Shipped, round 2 (2026-12-04 → 12-05; [`phase7_plan.md`](phase7_plan.md) §8)**

- Shell and navigation: a **Trips** section with Plan a trip, Saved plans and a new Drive history page; the sentence-case glossary (P7-D10) in [`engineering-guidelines.md`](engineering-guidelines.md#ui-copy); larger phone tab labels; per-page browser titles and a meta description; plain app background (grid only on landing and auth) — [#111](https://github.com/ayush-regmi/ChargeWaze/pull/111).
- Landing v2: "Know where to charge on your next EV trip.", Trip planner tab first, a DC → NY example result, phone-sized crops, plain-language captions, one source link and a personal footer — [#113](https://github.com/ayush-regmi/ChargeWaze/pull/113).
- Auth: example placeholders, the 8-character rule up front, **Forgot password?** with Supabase password recovery (P7-D12, your M-20) — [#110](https://github.com/ayush-regmi/ChargeWaze/pull/110); the demo link under the sign-in heading — [#114](https://github.com/ayush-regmi/ChargeWaze/pull/114).
- Demo reliability: the 504 was the Vercel function waiting on Render's free-plan cold start; the page now wakes the API, waits in the browser, and offers **Try again** and a public **View sample trip** (`/sample-trip`) — [#112](https://github.com/ayush-regmi/ChargeWaze/pull/112).
- Planner results: routes named by road, recommended stop count, "Adjust plan", "Starting battery · Edit" with its source, infeasible copy that names the stretch and offers fixes, stop names like "Tesla Supercharger · New Castle Avenue" — [#116](https://github.com/ayush-regmi/ChargeWaze/pull/116). No Google/Apple Maps icons (P7-D14): Apple forbids them without a written license, and Google's need Partner Marketing Hub approval.
- Chargers and maps: the **Chargers** name, "Matches your filters" cards, neutral pins with a legend, Back keeps the searched area, a directions map on the station page, taller maps on phones — [#117](https://github.com/ayush-regmi/ChargeWaze/pull/117).
- Dashboard and location: one "Last vehicle update" line with exact times in details; a location prompt that remembers the answer — [#115](https://github.com/ayush-regmi/ChargeWaze/pull/115).
- Close-out (P7-F20): the station-name formatter moved to `lib/` and used on Chargers cards and the station page (full name kept in "Listed as"); the trip detail map is as tall on phones as the others; landing and README screenshots re-taken from the Tesla demo; this section and the board.

**Left**

- **P7-D6 freshness threshold**: one config value (`telemetry_stale_after_minutes`, with `high_max_soc_age_minutes`) plus a Render env change, once [M-02](manual-test-log.md#m-02--event-cadence-over-a-few-days-p2-r2) measures the bZ's real reporting cadence.
- **P3-F9** (Phase 3 close-out) still waits on M-03 → M-06; it now runs on the Phase 7 UI.
- Your review of the Notion items (all "In progress", to-do lists checked against the merged code, PR numbers on the checked ones). Still open there: the Dashboard freshness threshold (M-02) and Google/Apple Maps icons (brand rules, P7-D14).
- **M-20**: Supabase password-reset URL and email template, after [#110](https://github.com/ayush-regmi/ChargeWaze/pull/110).

**Completion criteria**

- Every page renders light by default in the new palette, and the theme can be switched without a flash. Met ([#92](https://github.com/ayush-regmi/ChargeWaze/pull/92), [#100](https://github.com/ayush-regmi/ChargeWaze/pull/100)).
- Analytics shows real drives for the connected car. Met after the [#93](https://github.com/ayush-regmi/ChargeWaze/pull/93) recompute (M-19, 2026-12-03).
- Each Notion item's requests are checked against merged code. Done in P7-F9 (round 1) and P7-F20 (round 2); you move items to Done.

## 2. Vertical slices

Within each phase, work ships as full vertical slices (DB → backend → frontend → tests), not horizontal layers. First few slices in order:

1. **Sign-in slice** (Phase 1). User signs in → backend verifies JWT → Profile page shows `GET /api/v1/me`.
2. **Garage slice** (Phase 2). User connects Toyota → backend stores `vehicles` + `vehicle_specs` → Garage page lists it.
3. **Dashboard slice** (Phase 2). Smartcar webhook arrives → telemetry persists → Dashboard shows timestamped SoC/range.
4. **Map-and-search slice** (Phase 3). User searches a destination → Mapbox returns a route → map draws it.
5. **Compatible-stations slice** (Phase 3). AFDC returns stations near the route → frontend filters to the vehicle's connectors.
6. **Feasibility slice** (Phase 4). Planner answers "can I make this trip without charging?" for the simplest case.
7. **Charging-stop slice** (Phase 4). Planner inserts the smallest useful set of stops.
8. **Analytics slice** (Phase 5). One trip's predicted vs observed energy renders on the Analytics page.

Each slice: branch, acceptance criteria, tests, review, merge.

## 3. Machine-learning plan (post-MVP)

ML is a measurable improvement on top of the deterministic baseline, not a replacement. The deterministic model stays shipped.

### Stage A — Baseline (built during Phase 4)

Physics-inspired rules plus average consumption. Temperature and highway-speed adjustments added as data allows. All subsequent stages are judged against this baseline.

### Stage B — Supervised regression

Linear / Ridge regression first, then Random Forest and gradient-boosted models (XGBoost). Prediction target: trip energy in kWh (not dashboard range).

Features to start with:

| Feature | Source |
|---|---|
| Trip distance | Mapbox / odometer |
| Average speed | Route estimates or measured GPS |
| Elevation gain | Elevation provider |
| Outside temperature | Open-Meteo |
| Wind speed / direction | Open-Meteo |
| Initial SoC | Smartcar |
| Vehicle model | Smartcar + `vehicle_specs` |
| Historical consumption | ChargeWaze database |
| Trip duration | Observed trip or route estimate |

### Stage C — Personalization

Learn a per-user correction on top of the vehicle-level baseline. Start with a calibrated multiplier or small learned correction, graduate to more flexible models only when observation count justifies it.

### Stage D — Uncertainty-aware routing

Predict an expected consumption **and** a plausible uncertainty range. The planner uses the upper bound to inflate reserve SoC on high-uncertainty routes instead of treating every prediction as exact.

### Data-quality rules

SoC-to-energy conversion is only an approximation. Rules:

- Preserve raw readings and timestamps.
- Separate driving intervals from charging intervals before computing energy.
- Distinguish measured energy from SoC-inferred energy via `observed_trips.energy_source`.
- Discard or flag low-quality training examples (`observed_trips.quality_flag = 'low'`).
- Manufacturer-estimated range is not ground-truth consumption.

### Evaluation

Primary metrics:

\[
MAE = \frac{1}{n}\sum_{i=1}^{n} |E_i - \hat{E}_i| \qquad RMSE = \sqrt{\frac{1}{n}\sum_{i=1}^{n} (E_i - \hat{E}_i)^2}
\]

Also report arrival-SoC error in percentage points. Splits are trip-based and chronological to avoid leakage. No ML result is claimed in the README or resume unless the test-set metric beats the deterministic baseline on the same split.

### Training thresholds (guidelines, not guarantees)

- First 20–30 useful trips: inspect data quality, distributions, baseline errors.
- About 50+ varied trips: test simple personalized correction models.
- About 100–200+ varied trips: consider more flexible regression; adopt only if validation performance justifies it.

## 4. Per-feature Git workflow

For every substantial feature:

1. Define feature and acceptance criteria (link to the roadmap phase and PRD section).
2. The agent proposes an implementation plan.
3. Implement the smallest useful vertical slice.
4. Run tests, lint, and type checks.
5. Review diffs and real behavior.
6. Commit and merge.

Branch naming: `feature/<phase>-<slug>`. One branch per feature. Mock fixtures for Smartcar / Mapbox / AFDC in the default test run; real-API tests in a separately triggered workflow.

## 5. Risks and open questions

Tracked explicitly here and in the per-doc "open questions" sections.

| Risk | Owner | Resolution step |
|---|---|---|
| Smartcar event frequency on the Toyota is lower than Dashboard needs. | Phase 2 | Measure during Phase 2; if too low, add a polling fallback or widen the freshness threshold. |
| Canadian charging data is missing. | Phase 3 | **Resolved 2026-11-16 (F0):** AFDC returns Ontario stations with `country=all` (its default is `US`). No second provider needed. |
| Open-Meteo license is non-commercial. | Pre-ML | Confirm ChargeWaze stays non-commercial, or pick a different weather provider before Stage B. |
| Mapbox EV Routing becomes GA mid-project. | Ongoing | Stay on the self-built optimizer unless Mapbox EV Routing gives a clear win and acceptable pricing. |
| API costs exceed hobby budget. | Phase 6 | Add per-user rate limits in Phase 6; monitor Mapbox and Smartcar usage. |
| Public demo leaks real location history. | Phase 6 | Public demo loads only `is_simulated = true` rows; live mode is behind an allowlist. |

## 6. Portfolio deliverables

Measurable outcomes to claim (only after they're true). Status as of 2026-11-21; every number below was measured on the date given.

- [x] **Authenticated, multi-user full-stack web application.** Supabase Auth with JWKS verification ([ADR 0006](adr/0006-supabase-auth-jwks-lazy-profiles.md)), ownership checks that answer 404 on every user-owned resource, row level security on every `public` table, and a live-mode allowlist. Google sign-in works on production ([M-14](manual-test-log.md#m-14--production-setup-and-first-deploy-p6-f3-p6-f4), 2026-11-21).
- [ ] **Real Smartcar V3 integration with event-driven telemetry ingestion.** The code is done and tested with signed webhook fixtures: signature check, dedup, out-of-order handling, on-demand refresh. Closes when the real bZ is connected on production (the step left in M-14) and [M-01](manual-test-log.md#m-01--disconnected-cars-events-are-not-stored-p2-r1) and [M-02](manual-test-log.md#m-02--event-cadence-over-a-few-days-p2-r2) pass.
- [x] **Automated charging-aware route planner with battery constraints.** Route-ordered DP optimizer ([ADR 0008](adr/0008-route-ordered-dp-charging-optimizer.md)); every PRD §9 case has a passing test (Phase 4 above). Frederick → Toronto on recorded fixtures: 748.1 km, 121 candidates, whole `POST /routes/plan` 241–272 ms (median 243 ms), optimizer stage 22–25 ms (2026-11-19). The real-provider latency is recorded by M-10.
- [ ] **Real vehicle testing and documented routing edge cases.** The edge cases are documented and tested (PRD §9, [`phase4_plan.md`](phase4_plan.md) §5). Closes with the real-car checks [M-10](manual-test-log.md#m-10--real-key-frederick--toronto-plan-p4-f9) (real-key plan with the car), [M-07](manual-test-log.md#m-07--saved-trips-pages-p4-f7) (saved-trip pages) and [M-17](manual-test-log.md#m-17--per-vehicle-baseline-on-the-real-bz-p4-f8) (per-vehicle baseline).
- [ ] **Persisted trip analytics with provenance and data-quality indicators.** Built and tested end to end on signed webhooks and the simulated demo car: `is_simulated` and `source` on every row, high/medium/low quality flags with reasons, CSV = UI. A local demo seed on 2026-11-21 produced 3,308 simulated telemetry rows and 62 inferred legs (16 high, 37 medium, 9 low). Closes with [M-11](manual-test-log.md#m-11--real-drives-produce-observed-legs-p5-f8) (real drives produce legs with no manual step), which needs M-02 first.
- [x] **Deployed frontend / backend with CI and automated tests.** Vercel (web) and Render (API) with deploy and smoke workflows, both green on 2026-11-21 (M-14). On `main` at `0d7b27b`, run locally on 2026-11-21: 1,546 pytest, 513 Vitest (51 files) and 17 Playwright tests passed; ruff, mypy, ESLint and `tsc` clean. The API exposes 33 OpenAPI paths (37 operations).
- [ ] **ML model compared against a deterministic energy baseline.** Post-MVP (§3). Not started; no ML metric is claimed.

Not measured, so not claimed: test coverage (the repo has no coverage tooling), production planner latency with real providers (M-10), and any ML MAE/RMSE.

## 7. What's explicitly deferred

- React Native app. Web first; PWA before native.
- Live stall availability for providers that don't supply it.
- LLM chatbot features.
- Vehicle command endpoints (lock/unlock/charge control).
- Automatic background trip tracking without a native mobile client.

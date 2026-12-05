# ChargeWaze

ChargeWaze is a full-stack EV route planner and vehicle-analytics app. It reads a car's battery state from Smartcar V3, draws driving routes with Mapbox, and finds charging stations through the AFDC API (US and Canada). Its own optimizer then answers one question:

> Given my car's current charge and where I want to go, which charging stops get me there fastest without dropping below my reserve, or why can't I get there at all?

Once you've driven, ChargeWaze compares what it predicted with what the car reported.

**Live:** [chargewaze.vercel.app](https://chargewaze.vercel.app). Sign-in is limited to an allowlist, because the production app holds real vehicle data. Anyone else can click **Get a demo** on the landing page or **Explore the demo** on the sign-in page: a shared, read-only account with a simulated car and trips ([`docs/demo-script.md`](docs/demo-script.md)).

![Plan a trip in the light theme: Washington, DC to New York, NY via I-95 with one recommended stop at Clara Barton Service Area (22% → 56%, 10 min), arriving with 16% after 4 h 30 min, drawn in purple on the map (public demo, simulated Tesla Model Y)](docs/images/trip-planner.png)

## What it does

| Page | What you get |
|---|---|
| **Dashboard** | The car's latest battery level, range, odometer and charging state, each with the time it was recorded. Stale readings are marked, and **Refresh** fills gaps when webhooks were missed ([ADR 0010](docs/adr/0010-on-demand-vehicle-refresh.md)). |
| **Plan a trip** | Search an origin and destination, pick a route (named by its roads), and get a plan: charging stops with arrival and departure charge, charging time per stop, total trip time, and the factors the estimate did and didn't use. If no plan exists, it says why (for example `DESTINATION_UNREACHABLE`) instead of drawing a route anyway. |
| **Chargers** | Stations near a place, filtered to your car's connectors, each card saying which connectors match; network, power, favorites, and a directions map on each charger's page. |
| **Trips** | **Saved plans** you kept and **Drive history**, the drives inferred from telemetry. Once you drive a saved plan, its page shows planned against actual energy and arrival charge. |
| **Analytics** | Consumption by day, week or month, estimated vs observed energy, per-drive quality flags with reasons, and a CSV export that matches the page. |
| **Garage and Profile** | Connect or disconnect cars through Smartcar Connect, edit vehicle specs, set planning preferences, change your display name and theme (light, dark or system), review privacy consents, and delete the account. |

Screenshots of each page are in [the tour below](#screenshots).

## Architecture

The Next.js app only talks to one backend, a FastAPI modular monolith. Every third-party call (Smartcar, Mapbox with the secret token, AFDC, Supabase admin) goes through an adapter in `services/api/app/integrations/`. The only exceptions are the map tiles and the sign-in flow, which the browser reaches with public keys. More detail is in [`docs/architecture.md`](docs/architecture.md).

```mermaid
flowchart TB
    subgraph Browser["Browser"]
        Web["Next.js web app (Vercel)"]
        GL["Mapbox GL JS, public token"]
    end

    subgraph API["FastAPI modular monolith (Render, Docker)"]
        Gate["auth: Supabase JWT, live allowlist or demo gate, rate limits"]
        Hook["webhooks: HMAC check, dedup by event ID"]
        Mods["modules: vehicles, trips, places, stations, routing + energy, analytics, users"]
        Adapters["integrations/*: smartcar, mapbox, stations (AFDC), supabase admin"]
        Gate --> Mods
        Hook --> Mods
        Mods --> Adapters
    end

    subgraph Providers["Third-party APIs"]
        Smartcar["Smartcar V3"]
        Mapbox["Mapbox Directions, Search Box, tiles"]
        AFDC["AFDC stations, US + Canada"]
    end

    DB[("Postgres + Auth (Supabase)")]
    Ops["Sentry (scrubbed errors), GitHub Actions (CI, deploy, smoke)"]

    Web -->|"HTTPS + JWT, /api/v1/*"| Gate
    Web -->|sign-in| DB
    GL -->|tiles| Mapbox
    Mods <--> DB
    Adapters --> Smartcar
    Adapters --> Mapbox
    Adapters --> AFDC
    Smartcar -->|signed webhooks| Hook
    API -.-> Ops
```

The public demo is one shared account in the production deployment (`DEMO_USER_ID`, [ADR 0012](docs/adr/0012-demo-account-in-production.md)). It is read-only except trip planning, sees only its own simulated rows (every query is scoped to the caller), and can't connect a car ([`architecture.md`](docs/architecture.md) §7.2).

### How the planner works

1. Mapbox returns driving routes; you pick one.
2. If the car reaches the destination above its reserve, the plan has no stops.
3. Otherwise the stations module fetches DC fast chargers along the route. It keeps those with a connector the car supports and a known power, and drops those beyond your maximum detour.
4. A dynamic program over (charger, departure charge on a 1 % grid), in route order, finds the plan with the least total time. That time is charging time from the car's charging curve, plus detour, plus a per-stop overhead. The reserve holds at every arrival ([ADR 0008](docs/adr/0008-route-ordered-dp-charging-optimizer.md)).
5. Energy comes from a deterministic per-vehicle baseline (kWh/km) ([ADR 0004](docs/adr/0004-deterministic-energy-baseline-before-ml.md)). Each plan lists what the estimate doesn't model: temperature, speed, elevation, traffic, charger queues.

On the recorded Frederick, MD → Toronto, ON route (748 km, 121 candidate chargers), a whole `POST /api/v1/routes/plan` request took 241–272 ms (median 243 ms) on fixtures, and the optimizer stage took 22–25 ms (measured 2026-11-19, [roadmap](docs/development-roadmap.md) Phase 4). Real Mapbox and AFDC calls add network time on top.

### Telemetry and trip history

- **Ingestion.** Smartcar sends signed webhooks. The API verifies the HMAC, deduplicates by event ID, keeps the provider's `recorded_at`, and caches the latest state, so the Dashboard never calls Smartcar on a page load ([ADR 0002](docs/adr/0002-smartcar-v3-webhook-telemetry.md)).
- **Drive inference.** An in-process hook infers drives ("legs") from gaps in the charge and odometer readings and grades each one high, medium or low quality ([ADR 0009](docs/adr/0009-in-process-post-ingest-hook-for-trip-inference.md)). It then matches legs to saved plans and stores the prediction error.
- **Provenance.** Every row carries its source and an `is_simulated` flag, and analytics leave simulated data out unless asked.

### Stack

| Layer | Choice |
|---|---|
| Web | Next.js 16, React 19, TypeScript, Tailwind CSS, shadcn/ui, Mapbox GL JS |
| API | Python 3.12+, FastAPI, Pydantic, SQLAlchemy, Alembic |
| Data and auth | Postgres and Auth on Supabase (row level security on every `public` table) |
| Providers | Smartcar V3 (webhooks), Mapbox Directions and Search Box, AFDC stations |
| Hosting | Vercel (web), Render (API, Docker), Supabase |
| Quality | pytest, Vitest + React Testing Library, Playwright; ruff, mypy, ESLint, `tsc`; Sentry; a production smoke workflow |
| Tooling | npm workspaces + Turborepo, `uv` ([ADR 0005](docs/adr/0005-npm-turborepo-uv-tooling.md)) |

## Screenshots

All screenshots come from the public demo (the simulated 2026 Tesla Model Y) in the default light theme, taken on 2026-12-05 from production ([chargewaze.vercel.app](https://chargewaze.vercel.app)). Two were taken from a local build seeded with the same [`seed_demo.py`](services/api/scripts/seed_demo.py) data, because they show changes not yet deployed: **Chargers** (short charger names) and the **landing page** (its example trip, re-measured in this update). **The vehicle, its telemetry, its drives and its saved plan are simulated** (seeded daily); the banner on each page says so, and it's hidden in the screenshots. Routes, maps and stations are live Mapbox and AFDC data. Searches are near Washington, DC and the new plan runs from Washington, DC to New York, NY; no screenshot shows a home or street address.

![Landing page: "Know where to charge on your next EV trip.", Start for free and Get a demo, and an example result from the demo, "Washington, DC → New York, NY · 229 mi · 1 stop · 4 h 30 min", above the Dashboard's car card](docs/images/landing.png)

**Landing page.** What ChargeWaze does, an example result from the demo, **Start for free**, and **Get a demo**, which signs in to the shared demo account.

| | |
|---|---|
| ![Sign-in page: "Explore the demo without an account" under the heading, email and password with Forgot password?, Continue with Google, and a phone-sized planner screenshot on the right](docs/images/sign-in-demo.png) **Sign-in.** **Explore the demo without an account** under the heading signs in to the shared demo account; **Forgot password?** sends a reset email. | ![Dashboard for the simulated 2026 Tesla Model Y: one "Last vehicle update" line, car illustration, 65% battery, 179 mi range, odometer, not charging, cable unplugged, and View vehicle, Find chargers and Plan a trip](docs/images/dashboard.png) **Dashboard.** One "Last vehicle update" time, with a reading's own time only when it's older and every exact time under **Reading times**; the demo shows a calm "simulated data, refreshed daily" note instead of a stale warning. |
| ![Chargers near Washington, DC: DC fast chargers of 150 kW or more within 10 mi for the car's NACS and J1772 connectors; cards such as "Tesla Supercharger · M Street Northeast" over "Washington, DC" with "Matches your filters · 8 NACS (Tesla) ports, up to 250 kW", and neutral pins with a legend on the map](docs/images/charging.png) **Chargers.** Starts from DC fast, 150 kW+ stations within 10 mi that fit the car's connectors; each card says which connectors match, and every filter can be changed. | ![Plan a trip: Washington, DC to New York, NY via I-95 with one recommended stop, the route in purple](docs/images/trip-planner.png) **Plan a trip.** Routes named by their roads, a charging plan with arrival and departure charge, the total time and its breakdown, and **Open directions** in Google Maps or Apple Maps. |
| ![Saved Frederick, MD to Toronto, ON plan: planned vs actual distance, energy and charge, and four high-quality matched legs](docs/images/trip-planned-vs-actual.png) **Saved plan.** The plan next to the four drives matched to it. | ![Drive history: drives with medium and high quality badges, a "Simulated" tag, and Confirm / Reject buttons](docs/images/observed-drives.png) **Drive history.** Drives inferred from telemetry, each graded with a reason. |
| ![Analytics for the simulated Tesla Model Y: 1,740 mi driven over 49 trips, 291 Wh/mi observed vs 286 Wh/mi estimated, distance per week and observed vs estimated consumption charts, with simulated data labeled](docs/images/analytics.png) **Analytics.** Consumption over time and prediction error, with simulated data labeled. | |

## Status

All MVP features (Phases 1–6) are merged and production is live; Phase 7 (brand palette, light theme, landing page and page polish, [`docs/phase7_plan.md`](docs/phase7_plan.md)) is merged and deployed too ([`docs/development-roadmap.md`](docs/development-roadmap.md)). What's still open is checks that need the real car or accounts, listed in [`docs/manual-test-log.md`](docs/manual-test-log.md):

| Phase | State |
|---|---|
| 1 Foundation | Complete |
| 2 Vehicle integration | Code complete. Waits on real-car checks M-01 and M-02 (disconnect, event cadence). |
| 3 Maps and chargers | Code complete. Waits on real-key checks M-03 to M-06. |
| 4 Charging-aware planner | Code complete. Waits on M-07 and M-10 (saved-trip pages and a real-key plan with the car). |
| 5 History and analytics | Code complete. Waits on M-11 (real drives produce legs). |
| 6 Production and portfolio | Production deployed and smoke-tested (M-14, 2026-11-21). The public demo account is live on production (M-18, 2026-12-02). |
| 7 Brand, theme and page polish | Round 1 merged and deployed (2026-12-04); round 2 from the Notion backlog merged (2026-12-05): navigation and glossary, landing v2, password recovery, demo reliability, planner results, Chargers and maps, Dashboard timestamps and location ask. The freshness threshold (P7-D6) waits on M-02. |

Test suites on `main` at `abedc70`, run locally on 2026-12-04: 1,787 pytest tests, 698 Vitest tests (66 files) and 36 Playwright tests passed; ruff, mypy, ESLint and `tsc` were clean. The API has 33 OpenAPI paths (38 operations).

Machine-learning energy models are post-MVP. No ML result is claimed until one beats the deterministic baseline on the same chronological split.

## Run it locally

You need Node (version in [`.nvmrc`](.nvmrc)), [`uv`](https://docs.astral.sh/uv/) and Docker. Run every command below from the repository root; the ones that need `services/api` change into it in a subshell, so the next block still starts at the root.

```bash
npm install
```

```bash
docker compose up -d
```

```bash
(cd services/api && uv sync --group dev)
```

Copy [`services/api/.env.example`](services/api/.env.example) to `services/api/.env` and [`apps/web/.env.example`](apps/web/.env.example) to `apps/web/.env.local`, then fill in your Supabase, Mapbox and AFDC values. Never commit them. Smartcar values are only needed to connect a car.

```bash
(cd services/api && uv run alembic upgrade head)
```

The typed API client is generated from FastAPI's OpenAPI document and isn't committed, so generate it before the first build or type check:

```bash
uv run --project services/api python services/api/scripts/export_openapi.py && npm run generate --workspace=packages/api-client
```

Then start the API and the web app:

```bash
(cd services/api && uv run fastapi dev app/main.py)
```

```bash
npm run dev --workspace=apps/web
```

Checks (the same ones CI runs):

```bash
npm run lint && npm run typecheck && npm run test
```

```bash
(cd services/api && uv run ruff check && uv run mypy app && uv run pytest)
```

```bash
npm run test:e2e --workspace=apps/web
```

The backend tests need the local Postgres container. The Playwright suite starts its own API, web app, Supabase Auth stub and a Mapbox/AFDC stub that serves recorded responses, so it needs no keys. Ports and test databases are in [`docs/engineering-guidelines.md`](docs/engineering-guidelines.md#commands).

To try the demo locally, create a user, set `DEMO_USER_ID` to its ID and seed it with `scripts/seed_demo.py` (the flags are in [`docs/deployment.md`](docs/deployment.md) §13.2). The seed only touches that account and refuses one that holds real data.

## Repository layout

```
apps/web/               Next.js app (pages in app/, components/, Vitest in tests/, Playwright in e2e/)
services/api/           FastAPI app: app/modules/*, app/integrations/*, alembic/, scripts/, tests/
packages/api-client/    Typed client generated from the API's OpenAPI document
fixtures/               Recorded Smartcar, Mapbox and AFDC responses for tests and the demo seed
ml/                     Placeholder for post-MVP models
docs/                   Specs, ADRs, deployment and manual-check logs, images
```

## Documentation

- [`docs/product-requirements.md`](docs/product-requirements.md): features, acceptance criteria, MVP scope.
- [`docs/architecture.md`](docs/architecture.md): modules, provider adapters, webhook rules, routing algorithm, deployment.
- [`docs/api-contracts.md`](docs/api-contracts.md): the `/api/v1/*` surface and its conventions.
- [`docs/database-design.md`](docs/database-design.md): tables, provenance, retention.
- [`docs/deployment.md`](docs/deployment.md): production and demo setup, secrets, monitoring.
- [`docs/demo-script.md`](docs/demo-script.md): the demo walkthrough.
- [`docs/development-roadmap.md`](docs/development-roadmap.md): phases, completion criteria, portfolio deliverables.
- [`docs/manual-test-log.md`](docs/manual-test-log.md): checks that need a real car, real keys or accounts.
- [`docs/engineering-guidelines.md`](docs/engineering-guidelines.md): the rules every contributor follows, human or AI.

### Architecture decision records

| ADR | Decision |
|---|---|
| [0001](docs/adr/0001-nextjs-fastapi-modular-monolith.md) | Next.js frontend and a FastAPI modular monolith |
| [0002](docs/adr/0002-smartcar-v3-webhook-telemetry.md) | Smartcar V3 with webhook telemetry |
| [0003](docs/adr/0003-own-charging-optimizer-over-mapbox-ev-routing.md) | Build our own charging optimizer instead of Mapbox EV Routing |
| [0004](docs/adr/0004-deterministic-energy-baseline-before-ml.md) | Deterministic energy baseline before ML |
| [0005](docs/adr/0005-npm-turborepo-uv-tooling.md) | npm workspaces + Turborepo and uv |
| [0006](docs/adr/0006-supabase-auth-jwks-lazy-profiles.md) | Supabase Auth with JWKS verification and lazy profiles |
| [0007](docs/adr/0007-commit-agent-instructions.md) | Commit agent instructions; the guidelines are the single source of truth |
| [0008](docs/adr/0008-route-ordered-dp-charging-optimizer.md) | Route-ordered dynamic programming for charging stops |
| [0009](docs/adr/0009-in-process-post-ingest-hook-for-trip-inference.md) | In-process post-ingest hook for trip inference |
| [0010](docs/adr/0010-on-demand-vehicle-refresh.md) | On-demand vehicle refresh to fill webhook gaps |
| [0011](docs/adr/0011-rename-to-chargewaze.md) | Rename from Chargewise to ChargeWaze |

## Contributing

Rules for humans and AI agents live in [`docs/engineering-guidelines.md`](docs/engineering-guidelines.md). [`CLAUDE.md`](CLAUDE.md) and [`AGENTS.md`](AGENTS.md) point there ([ADR 0007](docs/adr/0007-commit-agent-instructions.md)). Secrets stay in the backend: no Smartcar secret or Mapbox secret token ever goes into a `NEXT_PUBLIC_*` variable.

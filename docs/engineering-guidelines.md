# ChargeWaze Engineering Guidelines

These are the rules every contributor follows, human or AI. This file is the single source of truth; [`CLAUDE.md`](../CLAUDE.md) and [`AGENTS.md`](../AGENTS.md) point AI assistants here (see [ADR 0007](adr/0007-commit-agent-instructions.md)).

Before you start a task:

1. Read this document.
2. Read the relevant files in [`docs/`](.) and the ADRs in [`docs/adr/`](adr/).
3. Check the acceptance criteria for the current phase in [`development-roadmap.md`](development-roadmap.md).

If the docs contradict each other, flag it in your PR and propose a fix before writing code.

## Stack

- Frontend: Next.js, React, TypeScript.
- Backend: Python 3.12+, FastAPI, Pydantic.
- Database: PostgreSQL, SQLAlchemy, Alembic.
- Authentication: Supabase Auth.
- Vehicle API: Smartcar V3 (see [`adr/0002-smartcar-v3-webhook-telemetry.md`](adr/0002-smartcar-v3-webhook-telemetry.md)).
- Maps: Mapbox.
- Testing: pytest, Vitest, Playwright.
- Monorepo tooling: npm workspaces + Turborepo on the JS side, `uv` on the Python side (see [`adr/0005-npm-turborepo-uv-tooling.md`](adr/0005-npm-turborepo-uv-tooling.md)).

## Architecture

- Business logic lives inside FastAPI, not Next.js.
- The browser never calls private provider APIs directly. All third-party calls (Smartcar, Mapbox server-side, AFDC, weather) go through adapters in [`services/api/app/integrations/`](../services/api). Nothing else imports vendor SDKs directly.
- Smartcar is V3 only. Ignore V2 tutorials and per-vehicle refresh-token patterns.
- ChargeWaze is a modular monolith. Modules depend down, not across. See [`architecture.md`](architecture.md#3-module-layout-modular-monolith).
- REST endpoints live under `/api/v1/*`. Breaking changes land under a new major version, not in place. See [`api-contracts.md`](api-contracts.md).
- API schemas stay consistent across endpoints (timestamps, units, error envelope, freshness fields).

## Workflow

1. Read the relevant documentation before editing anything.
2. For substantial features, propose a plan first (a short design note or GitHub issue).
3. Each session works on one feature at a time. Vertical slices — database, backend, frontend, tests — in that order. Several sessions may build different features in parallel only under the rules in [`plan.md`](plan.md#1-can-sessions-run-in-parallel-yes-with-four-conditions) (merged dependencies, disjoint files, one feature per lane, isolated databases and ports).
4. Define acceptance criteria before you implement. Link them to the phase in the roadmap.
5. Add unit tests for business logic. Add integration tests for anything that crosses a module boundary.
6. Run the relevant tests and lint checks locally before opening a PR.
7. Summarize changed files and test results in the PR description.
8. Never claim a test passed unless it actually ran.

## Security

- Every migration that creates a table in `public` also enables row level security. Supabase exposes `public` through its Data API with the browser's publishable key; `tests/test_migrations.py` fails CI if a table is missing RLS.
- Redirect targets taken from the URL (such as `?next=`) go through `safeNextPath()` in `apps/web/lib/safe-next.ts`. Never redirect to a raw query-string value.
- Never commit secrets or credentials. The only committed env files are the templates [`services/api/.env.example`](../services/api/.env.example) and [`apps/web/.env.example`](../apps/web/.env.example).
- Smartcar secrets (`SMARTCAR_CLIENT_SECRET`, `SMARTCAR_MANAGEMENT_TOKEN`, the Mapbox secret token) never go into `NEXT_PUBLIC_*` env vars or the browser bundle.
- Check ownership for every user-owned resource (`vehicles`, `planned_trips`, `observed_trips`, `vehicle_telemetry`). "Not owned by the caller" returns 404, not 403 with a leak.
- Validate Smartcar webhook signatures before persisting anything. See [`architecture.md`](architecture.md#5-webhook-ingestion-rules).
- Minimize and protect vehicle location data. Logs and Sentry breadcrumbs round coordinates; raw lat/lon never leaves the database untouched.
- Never send vehicle commands (lock, unlock, charge control) without explicit per-request authorization. Vehicle commands are not in MVP scope.

## Data and ML

- Keep simulated data separate from observed data. Everything seeded for the public demo is tagged `is_simulated = true`. Analytics and ML training sets filter it out by default.
- Store source timestamps and units on every externally derived row (`source`, `recorded_at`, `received_at`, raw `unit`).
- Never fabricate telemetry, charger availability, or route measurements. Missing data is shown as missing.
- Handle stale or missing vehicle signals explicitly in the UI — ask the user to confirm starting SoC when telemetry is stale.
- The deterministic energy model stays available as a fallback even after ML ships. See [`adr/0004-deterministic-energy-baseline-before-ml.md`](adr/0004-deterministic-energy-baseline-before-ml.md).
- ML work is reproducible: trip-based chronological splits, versioned model artifacts, documented baselines, reported MAE/RMSE.

## Project quality

- Prefer simple, maintainable implementations. Readable beats clever.
- Avoid unnecessary dependencies. Every new runtime dependency needs a reason in the PR.
- Document meaningful architectural decisions with a new ADR in [`adr/`](adr/).
- Do not add features outside the current task. If you find something that needs fixing, open a separate issue.

## UI design

Light, minimal and branded: white surfaces on a faint grid, hairline borders, no decorative shadows. Each color has one job ([ADR 0014](adr/0014-brand-palette-and-light-default-theme.md)):

- **Purple is the brand** (`primary`): primary buttons, links, the logo, the user's saved things, the map route, Refresh, the active nav item.
- **Green means live or good** (`success`): my location, charging, data up to date, Accept.
- **Red is destructive** (`destructive`): Disconnect, Sign out, Delete, errors.
- `warning` and `info` are status only; `chart-1` / `chart-2` are the two data series a chart compares.
- Black, white and grays for everything else: surfaces, text, borders, secondary actions.

Rules:

- Use the design tokens in `apps/web/app/globals.css` (`bg-background`, `text-muted-foreground`, `border-border`, `bg-primary`, `text-success`, …), never raw palette classes such as `text-neutral-500` or `bg-emerald-600`, and never arbitrary colors (`bg-[#…]`). If you need a token that doesn't exist, add it to `globals.css` for both themes.
- Theme: light by default. Dark mode is the `.dark` class on `<html>`, set from the `cw-theme` cookie (`components/theme/`). Tokens switch with the class, so no `dark:` color overrides. Don't use `prefers-color-scheme` directly. The picker is `ThemePicker`; pass it `initial={await getTheme()}`.
- Buttons come from `Button` / `buttonVariants`: `default` (purple, one per view), `success` (green, for confirming something good), `destructive` (solid red), and `outline`, `secondary`, `ghost`, `link` for everything else.
- Status pills come from `Badge`: `tone="brand"` for the user's own things (a saved trip), `success` / `warning` / `destructive` / `info` for status, `neutral` / `outline` otherwise.
- Inputs and selects use `fieldClass`, page titles `PageHeader` (all in `components/ui/`). Inline links use the `link` utility (purple, underlined).
- The `bg-grid` utility (faint grid + soft top glow) is for the landing page and the auth pages only. The signed-in app shell uses the plain `bg-background`, so the grid doesn't compete with chart gridlines, tables and form borders (P7-F13). A new standalone public layout adds `bg-grid` to its outermost container.
- Maps: `LazyMapView` for the map itself, `MapPane` for the list-beside-a-sticky-map layout. Map colors live in `mapPalette` (`components/map/map-view.tsx`) and mirror the tokens.
- Icons come from `lucide-react`, sized by the component (`size-4` by default), and are `aria-hidden` when a text label is present.
- Text on a colored fill meets 4.5:1 contrast; use the matching `*-foreground` token.
- Third-party brand marks keep their own colors where the brand requires it, such as the Google "G" on **Continue with Google** (`components/auth/google-icon.tsx`). lucide-react has no brand icons, so these are inline SVG.

### UI copy

Sentence case everywhere: nav labels, headings, buttons, tab titles ("Saved plans", not "Saved Plans"). Proper nouns keep their capitals (ChargeWaze, Tesla, Google). One word per thing (decision P7-D10):

| Use | For | Not |
|---|---|---|
| **Dashboard** | The home page after sign-in | — |
| **Trips** | The section holding the three pages below | Trip Planner (as the section) |
| **Plan a trip** | The planner (`/trips`), the action that creates a trip; its page title is "Trip planner" | — |
| **Saved plans** | Plans the user saved (`/trips/saved`); one is a "saved plan" | Saved trips |
| **Drive history** | Drives recorded from the car (`/trips/history`); one is a "drive" | Observed drives, Trip history |
| **Chargers** | The destination that finds and lists stations (`/charging`); one is a "charger" | Charging (as a destination) |
| **Charging status** | The car's own reading (charging, plugged in, not charging) | Chargers |
| **Garage** | The user's cars (`/garage`); one is a "car" | Vehicles |
| **Analytics** | Efficiency and trip charts (`/analytics`) | — |
| **Profile** | Account, preferences, privacy (`/profile`) | — |

- The nav (`apps/web/lib/nav.ts`) is the source for these labels. The phone tab bar and the Trips sub-navigation may use a short form (`shortLabel`: Plan, Saved, History) only when the full one can't fit.
- Browser tab titles are the page's own short title; the root layout's template adds the brand: `title: "Saved plans"` shows as "Saved plans · ChargeWaze". A page whose title already contains the brand (the landing page) uses `title: { absolute: … }`.

## Commands

Tooling is **npm workspaces + Turborepo** on the JS side and **`uv`** on the Python side. See [`adr/0005-npm-turborepo-uv-tooling.md`](adr/0005-npm-turborepo-uv-tooling.md).

### Setup (once per machine)

- Install Node (see [`.nvmrc`](../.nvmrc)) and `npm`.
- `brew install uv` on macOS, or use the official uv installer elsewhere.
- Install Docker. The backend test suite needs the local Postgres container (`docker compose up -d`); day-to-day dev points at hosted Supabase.
- From the repo root: `npm install`.
- Copy [`services/api/.env.example`](../services/api/.env.example) → `services/api/.env` and fill in Supabase values.
- Copy [`apps/web/.env.example`](../apps/web/.env.example) → `apps/web/.env.local` and fill in `NEXT_PUBLIC_*` values.

### Daily tasks

- Root (runs through Turborepo across all workspaces):
  - `npm run dev` — start every long-running dev server.
  - `npm run build` / `npm run lint` / `npm run test` / `npm run typecheck`.
- Workspace-scoped:
  - Frontend: `npm run dev --workspace=apps/web`, `npm run test --workspace=apps/web`, `npm run test:e2e --workspace=apps/web`.
  - E2E needs local Postgres (`docker compose up -d`), `uv`, and Playwright's browser (`npx playwright install chromium` in `apps/web`). It starts its own API (port 8765), web app (port 3100) and Auth stub, and uses a separate `chargewaze_e2e` database.
  - Backend (from [`services/api/`](../services/api)): `uv sync --group dev`, `uv run fastapi dev app/main.py`, `uv run pytest`, `uv run ruff check`, `uv run mypy app`.
  - Migrations: `uv run alembic upgrade head`, `uv run alembic downgrade -1`.
- Generated typed API client: `uv run --project services/api python services/api/scripts/export_openapi.py && npm run generate --workspace=packages/api-client`.
- Local Postgres: `docker compose up -d` (see [`../docker-compose.yml`](../docker-compose.yml)).

Never guess commands — run them to confirm they work before adding them here or to a PR description.

## Git workflow

- One branch per substantial feature. Branch name: `feature/<phase>-<slug>` (e.g. `feature/phase2-smartcar-connect`).
- Commits describe why, not just what. Reference the relevant ADR or doc section when a change makes an architectural choice.
- PRs include: summary, acceptance criteria met, test results, screenshots for UI changes, and notes on any new ADR.
- Mock fixtures for Smartcar / Mapbox / AFDC in the default test run. Live-API tests run in a separately triggered workflow with its own credentials.

## Agent-assisted development

[`CLAUDE.md`](../CLAUDE.md), [`AGENTS.md`](../AGENTS.md), and `.cursor/rules/` are committed and link here instead of repeating these rules. Add or change rules in this file only. Personal agent overrides go in gitignored `CLAUDE.local.md` / `AGENTS.local.md`.

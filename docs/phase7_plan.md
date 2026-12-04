# Phase 7 — Brand, theme and page polish (Notion backlog)

Status: **All features merged and deployed 2026-12-04; close-out P7-F9 in review; P7-D6 waits on M-02.** Approved 2026-12-02; W0 merged 2026-12-03 (#92, #93); W1 merged and deployed 2026-12-04 (#94–#96, #99–#105); W2 close-out (P7-F9) in the PR that adds this file · Baseline: `main` at `d9fcc0b` (#91 merged) · Source: the ChargeWaze **Backlog** board in Notion (13 items "Not started" on 2026-12-02; all 13 set to "In progress" by P7-F9 for your review)

This plan turns the Notion backlog into features that parallel Claude Code sessions can build without stepping on each other. It reuses the session model in [`plan.md`](plan.md) §2 (coordinator, one feature = one branch = one PR = one session, lanes, runtime isolation, checks). Only what's different is written here.

---

## 0. Before starting: what's left from the original plan

No planned **code** blocks this phase. Everything in `plan.md` is merged except P3-F9, which waits on your manual checks. Left over:

| Item | Kind | Action |
|---|---|---|
| `plan.md` §6/§7 are stale: P6-F6 and the M-16 workflow show "in progress" but merged (#79, #78); #77–#91 aren't listed. | Docs | Done in P7-F9 (the PR that adds this plan). |
| Open Dependabot PRs: #65 (Python minor), #81 (npm minor), #64 (ESLint 9 → 10, major). | Deps | Merge #65 and #81 **before** W1 if CI is green, so no feature branch fights a lockfile mid-wave. Leave #64 (major, likely config changes) until after Phase 7. **At close-out (2026-12-04):** #81 closed; open are #97 (Python minor), #98 (npm minor) and #64, which the `chore/eslint-10` task replaces. |
| M-14: connect the real bZ on production, set up alerts. | Manual (you) | Confirm the car is connected on production. R1 (§7) found Notion screenshots showing it connected since Nov 20, so the empty Analytics page may have another cause; the four SQL checks in §7 settle it. |
| M-01, M-02 → M-11 | Manual (you) | **M-02 now blocks P7-D6** (the freshness threshold): R1 saw 22–37 min between reports, so the number waits for a measured cadence. Also feeds Phase 5 "complete". |
| M-03 → M-04, M-05, M-06 → P3-F9 | Manual (you), then one feature | P3-F9 is the last planned feature. Run it after Phase 7 so its screenshots show the new UI. |
| M-07, M-10, M-15, M-16, M-17 | Manual (you) | Not blocking. M-07/M-10 screenshots are better taken after Phase 7. |

## 1. Backlog → features

| # | Notion item | Feature |
|---|---|---|
| 1 | Color Coding (green, black, white, purple) | P7-F0 |
| 2 | Background (Dub-like, faint grid, light default) | P7-F0 |
| 3 | In-app theme selection (light default) | P7-F0 (picker) + P7-F5 (placed on Profile) |
| 4 | Change Site Icon | P7-F0 |
| 5 | Landing Page | P7-F1 |
| 6 | Authentication (light, image on the right, demo link under the form) | P7-F2 |
| 7 | Trip planner | P7-F3 |
| 8 | Charging (+ favorites map) | P7-F4 |
| 9 | Dashboard | P7-F5 |
| 10 | Garage | P7-F5 |
| 11 | Analytics ("why no data", "do we need more Smartcar data") | P7-R1 (done, §7). Cause needs your production SQL checks; more Smartcar data won't fix it. |
| 12 | Profile | P7-F6 |
| 13 | Demo Mode (same theme; placeholders in Garage) | Theme comes free from P7-F0; raw signal codes in the demo seed → P7-F8 |

Each session reads its Notion page **including the screenshots** (Notion fetch, then `get_file_download_urls`) before planning. The screenshots carry details the text doesn't (which Charging filters to default, which "placeholders").

## 2. Decisions

Settled with you on 2026-12-02:

| ID | Decision |
|---|---|
| P7-D1 | **Palette roles.** Purple is the brand: primary buttons, links, logo, saved trips, map route, Refresh. Green means live/good: "my location", charging, "data up to date", Accept. Red stays destructive (Disconnect, Sign out, Delete account). Black/white/grays for surfaces and text. Recorded in a new **ADR 0014**, which supersedes the "monochrome, color for meaning only" rule in `engineering-guidelines.md` (that doc is updated in the same PR, per CLAUDE.md). |
| P7-D2 | **Theme.** Light by default, for everyone, including signed-out pages. Dark mode moves from `prefers-color-scheme` to a `.dark` class on `<html>`. The choice (light / dark / system) lives in a browser cookie, read server-side in the root layout so there's no flash. No migration; works for the read-only demo. |
| P7-D3 | **Car image.** One generic EV crossover illustration we own (SVG, transparent, tinted by theme tokens). Same image for every car. |
| P7-D4 | **Agents.** Coordinator + one session per feature, as in `plan.md` §2. |

Proposed (the owning session confirms in its plan):

| ID | Proposal |
|---|---|
| P7-D5 | **Map style.** Switch to Mapbox Standard with the `faded` theme and `lightPreset` following the app theme (day / night), so the map sits closer to the UI. Runtime config only; no Mapbox Studio style to maintain. Map follows the theme class, not the OS. |
| P7-D6 | **Freshness threshold: waits for M-02 (your call, 2026-12-03).** One number (`telemetry_stale_after_minutes`, now 15) for both the Dashboard color and the planner's starting-SoC prompt; two thresholds would show "up to date" while the planner asks for SoC. The backlog's 25 min is too tight: R1 saw 22–37 min between reports. Set it from M-02's measured cadence in a one-line config + Render env change. The related trip-quality cutoff (`high_max_soc_age_minutes` = 15) is retuned at the same time. |
| P7-D9 | **No new Smartcar permissions in Phase 7.** Location, tires, speed, climate need a new permission, an owner reconnect and a privacy decision; they wait for an ADR before ML Stage B. The only new signal is `charge-timetocomplete` (no reconnect, no migration), folded into P7-F5. The former P7-F7 is dropped. |
| P7-D7 | **Landing page at `/`.** Public route; `proxy.ts` stops redirecting `/` (signed-in users still land on `/dashboard` from the landing CTA). "Start for free" → `/sign-up`, "Get a demo" → the existing demo sign-in action. Screenshots come from the app (light theme), stored under `apps/web/public/landing/`. |
| P7-D8 | **Display name.** New `PATCH /api/v1/me` (`display_name` only, 1–128 chars, trimmed). Column already exists; no migration. Demo account gets the usual `403 DEMO_READ_ONLY`. |

## 3. Waves and dependencies

```
W0  P7-F0 Design foundation ──────────────┐     P7-R1 Data investigation (read-only)
                                          │            │
W1  P7-F1 Landing   P7-F2 Auth   P7-F3 Planner   P7-F4 Charging   P7-F5 Vehicle pages → P7-F6 Profile   P7-F8 Demo data
                                                                                  (API-client lane)
W2  P7-F9 Close-out          (+ one-line threshold change after M-02, P7-D6)
```

- **W0** (2 sessions): P7-F0 is the foundation every page uses (tokens, button variants, theme, background, map style). P7-R1 was read-only. Both done (§6).
- **W1** (run **3 at a time**, per `plan.md` §2.7): start after P7-F0 merges. Suggested order: F3, F4, F5 first (the pages you use most), then F1, F2, F8, and F6 once F5 has released the API-client lane. F8 only touches the seed script, so it can slot in any time.
- **W2**: after W1 merges.

## 4. Features

Every brief: `plan.md` §2.2 workflow (plan → your approval → build → §2.5 checks → PR, don't merge), plus a **visual check**: run the app, screenshot the changed pages in light and dark, at desktop and 375 px width, and put the screenshots in the PR. Demo account and a real account both.

### P7-F0 — Design foundation (W0)

Branch `feature/phase7-design-foundation`. Holds the **dependency lane** if it needs a package (it shouldn't).

- ADR 0014 (P7-D1, P7-D2) and the UI section of `engineering-guidelines.md`.
- `globals.css`: purple `--primary`, green `--success`/new `--live` if needed, red `--destructive`; `.dark` class variant replacing the media query; background tokens; a `bg-grid` utility (faint grid + soft top glow, Dub-like) used by the app shell and auth layout.
- `components/ui/button.tsx`: `default` = purple, new `success` (green), solid `destructive` (red). Existing call sites keep working.
- Theme: cookie read in `app/layout.tsx`, `<html class>` set server-side; `components/theme/theme-picker.tsx` + its server action (P7-F6 places it on Profile).
- Site icon: `app/icon.svg` + `app/apple-icon.png` from `LogoMark` (purple), remove `app/favicon.ico`; logo in purple.
- Map: `components/map/map-view.tsx` style per P7-D5, theme-aware; `components/map/map-pane.tsx`, a sticky map container that fills the viewport height beside a scrolling list (used by F3, F4); `components/places/use-my-location.tsx` in green.
- Owns: `app/globals.css`, `app/layout.tsx`, `app/icon.*`, `app/favicon.ico`, `components/ui/*`, `components/brand/*`, `components/theme/*` (new), `components/map/*`, `components/places/use-my-location.tsx`, `app/(app)/layout.tsx`, `app/(auth)/layout.tsx` (background only), `components/nav/*`, ADR 0014, `engineering-guidelines.md`.
- Done when: every page renders in light by default with the new palette; switching the cookie flips to dark without a flash; existing Vitest/Playwright pass (fix snapshot/class assertions it breaks).

### P7-R1 — Data investigation (W0, read-only, can use a cheaper model)

No branch; writes a report into its own section below and messages the coordinator. Answers:

1. Why does Analytics show no data for your real account? (Expected: no connected car on production since M-14. Confirm from the code path and, with your OK, a read-only production query.)
2. Which Dashboard/Garage fields show "Not reported" for the bZ, and why: signal not in `SIGNAL_MAP`, `VEHICLE_NOT_CAPABLE`, or not in our Smartcar permissions/webhook subscription?
3. What else your Smartcar plan exposes for the bZ (e.g. location, tire pressure, battery temperature, cabin/outside temperature, charge time remaining) and which would earn a place: fills the empty Dashboard, improves the energy model, or feeds Stage B ML features. Recommend a short list for P7-F7 with the cost (new permission → users must reconnect? migration? webhook config?).

### P7-F1 — Landing page (W1)

Branch `feature/phase7-landing`. Dub-style: header with logo, GitHub link, Sign in / Sign up; hero with title and logo; three tabs/buttons that swap screenshots of Planner, Charging, Analytics; footer section "still in development — join me (GitHub) / recruit me (LinkedIn)". Light background. P7-D7.
- Owns: `app/page.tsx` (new), `components/landing/*` (new), `apps/web/public/landing/*`, `proxy.ts` (root-route rule only), `next.config.ts` (remove the `/` → `/dashboard` `redirects()` block only; coordinator-approved 2026-12-03: config redirects run before `proxy.ts`), `e2e/landing.spec.ts`.
- "Recruit me" links to `https://www.linkedin.com/in/ayush-regmi-b4729217b/`, kept in one constant so it can become the portfolio URL later. "Join me" links to `https://github.com/ayush-regmi/ChargeWaze`.

### P7-F2 — Sign in / Sign up (W1)

Branch `feature/phase7-auth-pages`. Two-column layout like your reference: form on the left, Charging-page screenshot on the right (hidden on mobile); "Explore the demo" moved under the form; buttons in brand purple; Google button kept.
- Owns: `app/(auth)/sign-in/*`, `app/(auth)/sign-up/*`, `app/(auth)/layout.tsx` (layout, after F0), `components/auth/*`, `components/demo/demo-sign-in.tsx`, `apps/web/public/auth/*`, related tests.

### P7-F3 — Trip planner (W1)

Branch `feature/phase7-planner-polish`. Bigger map using `MapPane` (no blank space under it while the list scrolls); start location green; saved trips purple; empty-state dashed border faint purple; readable text on the orange/warning backgrounds (contrast ≥ 4.5:1); Google Maps / Apple Maps logos on the open-in-maps buttons; the details under them collapsed behind a toggle.
- Owns: `app/(app)/trips/**`, `components/trips/*`, `e2e/planner.spec.ts`, `e2e/trip-planner.spec.ts`.
- Map brand logos: use official marks only within their brand guidelines, or a neutral map pin + label if the license is unclear.

### P7-F4 — Charging (W1)

Branch `feature/phase7-charging-polish`. Same `MapPane` layout on the Charging list and the Favorites tab; "Use my location" green (from F0); default filters per the Notion screenshot (likely DC fast + the car's connector), still changeable; URL params keep working.
- Owns: `app/(app)/charging/**`, `components/stations/*`, `e2e/favorites.spec.ts`, `e2e/auto-location.spec.ts`.

### P7-F5 — Dashboard and Garage (W1)

Branch `feature/phase7-vehicle-pages`. One session because both pages share the refresh button, freshness badge and state cards.
- Freshness: green "Up to date" under the threshold, yellow past it, reading the API's existing stale flag. The threshold number itself is **not** changed here (P7-D6 waits for M-02).
- Refresh: charge/battery icon, purple, and it **stays in place** while refreshing (fix the layout shift).
- Dashboard: car illustration (P7-D3) and a layout with less empty space (not cluttered): e.g. hero card with car + SoC/range, then compact cards. Keep the demo's neutral "simulated data" note (`vehicle-state-view.tsx` demo branch).
- New state fields (R1 §2): expose `cable_connected` and `charging_status_detail` (already stored, not returned) and add `charge-timetocomplete` → `charging_time_remaining_min` to `SIGNAL_MAP`, the vehicle state API, `VehicleStateSignals`, the contract and the generated client. Show time remaining only while charging. Manual step for you: tick the signal on the production webhook in the Smartcar Dashboard.
- Per field (R1): battery, range, odometer, charging as today; charging + cable connected → green; battery < 30 % → red; charging power → "Not provided by this car" (Smartcar offers no wattage for the 2026 bZ); **no** charge-limit card (not offered for this car). Garage "Supported data" chips show their latest values, not bare capability names; specs labelled by source (catalog or your own value).
- Garage: fill the space under the car list; Set as primary = purple, Disconnect = red.
- Owns: `app/(app)/dashboard/*`, `app/(app)/garage/**`, `components/dashboard/*`, `components/garage/*`, `public/vehicles/*` (illustration), `services/api/app/integrations/smartcar/schemas.py` (`SIGNAL_MAP`), `services/api/app/modules/vehicles/*` (state schema/service), `docs/api-contracts.md` vehicle-state section, `packages/api-client` (regenerated), `e2e/garage-dashboard.spec.ts`. **First holder of the API-client lane** in W1.

### P7-F6 — Profile (W1)

Branch `feature/phase7-profile`. Wider layout (use the space), editable display name (P7-D8), theme picker placed here, Accept = green, Sign out = red in its own section with a short "Sign out of ChargeWaze" line, Delete account solid red.
- Owns: `app/(app)/profile/*`, `components/profile/*`, `components/auth/sign-out-button.tsx` (coordinate with F2: F2 doesn't touch this file), `services/api/app/modules/users/*`, `docs/api-contracts.md` §3.1, `packages/api-client` (regenerated), `e2e/account-deletion.spec.ts`. **Second holder of the API-client lane**: start after P7-F5 merges, or rebase and regenerate the client after it.

### P7-F7 — dropped

Folded into P7-F5 (`charge-timetocomplete`); everything else deferred by P7-D9.

### P7-F8 — Demo data (W1)

Branch `feature/phase7-demo-data`. Fix the seed bug R1 found: `seed_demo.py` stores Smartcar codes (`charge-ischarging`) in the demo vehicle's supported signals where the app expects ChargeWaze codes, so the demo Garage shows raw codes. Seed ChargeWaze codes, plus `cable_connected` and `charging_status_detail` readings. Don't seed charging power or charge limit (the real bZ never sends them). Owns: `services/api/scripts/seed_demo.py`, its tests, `docs/demo-script.md`. The demo reseeds daily, so production picks it up after merge. `charging_time_remaining_min` readings can be added once P7-F5 merges.

### P7-F9 — Close-out (W2)

Branch `feature/phase7-closeout`. New screenshots in `docs/images/` and README (**no real locations**: charging searches near Washington, DC; trips DC → New York, NY for new screenshots; existing Frederick city references are fine, no street address; your decision 2026-12-04), roadmap Phase 7 status, every Notion item set to **In progress** (never Done: you review and move each one) with its request list turned into to-do checkboxes, finished ones checked with their PR link, full check run (pytest, Vitest, Playwright, lint, types) recorded with counts.

## 5. Hotspots for this phase

On top of `plan.md` §2.3:

| File(s) | Rule |
|---|---|
| `app/globals.css`, `components/ui/*`, `components/map/*`, `components/brand/*`, `components/theme/*` | P7-F0 only. A W1 session that needs a token or variant asks the coordinator; it's added in a small follow-up PR, not in the feature branch. |
| `app/(app)/layout.tsx`, `components/nav/*` | P7-F0 only. |
| `packages/api-client` | **API-client lane**: P7-F5, then P7-F6. |
| `services/api/app/core/config.py` | Nobody in W1. The P7-D6 threshold change lands after M-02. |
| Playwright ports | Sessions add 100 per session (`plan.md` §2.4). Six W1 features, three at a time: 3200/3300/3400. |

## 6. Status board (coordinator updates this)

| ID | Status | Branch / PR | Notes |
|---|---|---|---|
| P7-F0 | merged 2026-12-03 | `feature/phase7-design-foundation` / #92 | Deployed. ADR 0014. W1 builds on its tokens, button variants, `MapPane` and theme picker. |
| P7-R1 | done 2026-12-03 | — | Read-only. Report summarized in §7. |
| P7-F3 | merged 2026-12-03 | `feature/phase7-planner-polish` / #94 | Codex: no findings. Ports 3200/8865/54499. Coordinator-approved: also owns `components/map/types.ts` + `map-view.tsx` for an optional `centerTone` prop (green my-location dot); F4 can use it after F3 merges. |
| P7-F4 | merged 2026-12-03 | `feature/phase7-charging-polish` / #95 | Codex: no findings. Defaults: DC fast, 150 kW+, 10 mi (25 km), on top of the car's connectors. Ports 3300/8965/54599. |
| P7-F5 | merged 2026-12-03 | `feature/phase7-vehicle-pages` / #96 | Owner's car images (silver = light, dark = dark). Released the API-client lane. Ports 3400/9065/54699. No `charge-timetocomplete` (0 values in production). |
| P7-F1 | merged 2026-12-04 | `feature/phase7-landing` / #101 | Deployed (5d6d033). Merged with a merge commit, so the earlier Frederick screenshots (6e00061, 67988b3) are in main's history; you said Frederick city is fine. |
| P7-F2 | merged 2026-12-04 | `feature/phase7-auth-pages` / #99 | Deployed (5d6d033). |
| P7-F6 | merged 2026-12-04 | `feature/phase7-profile` / #100 | Deployed (5d6d033). Released the API-client lane. |
| P7-F8 | merged 2026-12-04 | `feature/phase7-demo-data` / #102 | Deployed (5d6d033); daily reseed ran 06:51 after the deploy, so the Model Y is in the demo. **The Garage specs-note fix (72cf822) was not merged**: GitHub hadn't picked it up when #102 merged (PR head a970e38). Follow-up `fix/garage-specs-note` / #105 merged 2026-12-04. |
| P7-F7 | dropped | — | Folded into F5 (P7-D9). |
| P7-F9 | PR open 2026-12-04 | `feature/phase7-closeout` / this PR | Ran unattended (local task `p7-f9-closeout`). Adds this file, refreshes `plan.md` §0/§6/§7 and the roadmap (Phase 7 section), re-captures `docs/images/` in the light theme (plus `landing.png`), full check run in the PR. Notion: 13 items → In progress (not Done), page lists → to-do checkboxes with finished ones checked; you move them to Done after review. |
| ESLint 10 (#64) | scheduled 2026-12-04 (local task `eslint-10-upgrade`) | `chore/eslint-10` | Dependency lane, outside Phase 7's features. Ends in a PR replacing Dependabot #64; not tracked further here. |
| P7-F10 | merged 2026-12-03 | `feature/phase7-trip-inference-fix` / #93 | ADR 0015, `TRIPS_SOC_MATCH_TOLERANCE_MINUTES` (default 5). Deployed; recompute run and Analytics shows data (your manual check M-19, 2026-12-03). Backend bug fix found from your production queries (§7): SoC at shared leg boundaries never matched; parked time counted as SoC staleness. After merge: one `recompute` with `"full": true`. |
| Flake fix | merged 2026-12-04 | `fix/charging-e2e-flake` / #103 | Fixes `charging-defaults.spec.ts:56` (hit #100 and #99 in CI): the spec now lengthens the page with a stylesheet instead of adding an element before hydration. Spec-only. Local: lint, typecheck, Vitest, Playwright 25/25. |
| Race fix | merged 2026-12-04 | `fix/profile-create-race` / #104 | Deployed (5d6d033); main CI green after #100. |
| P7-D6 threshold | blocked (M-02) | — | Still open after P7-F9. One-line config (`telemetry_stale_after_minutes`, and `high_max_soc_age_minutes` with it) + Render env change once M-02 measures the cadence. Consider R1's "parked and not charging = up to date" rule (§7). |

## 7. R1 report (summary, 2026-12-03)

**Why Analytics is empty: not confirmed.** The code path (webhook → post-ingest hook, ADR 0009 → leg inference → analytics query) has no break. Notion screenshots show the bZ connected since Nov 20, so "no car" is probably not the cause, unless those screenshots came from a dev database. Leading suspects: readings too sparse for legs to form (22–37 min between reports seen), legs stuck in `needs_review` (excluded from totals), or the hook failing silently (`ingest_hook_failed` is logged without detail). More Smartcar data wouldn't help: Analytics already has odometer, SoC and charging status. Read-only checks for you, in the production Supabase SQL editor:

```sql
-- 1. the real vehicle(s)
select id, make, model, year, connection_status, is_simulated, connected_at,
       supported_signals, latest_state->>'recorded_at' as last_state_at
from vehicles where not is_simulated;

-- 2. telemetry volume per signal, last 14 days
select signal_code, count(*) as rows, count(value) as rows_with_value,
       min(recorded_at) as first, max(recorded_at) as last
from vehicle_telemetry
where not is_simulated and recorded_at > now() - interval '14 days'
group by 1 order by 1;

-- 3. does the odometer move, and how often?
select recorded_at, value, source
from vehicle_telemetry
where not is_simulated and signal_code = 'odometer'
  and recorded_at > now() - interval '14 days'
order by recorded_at;

-- 4. legs, if any
select start_time, end_time, distance_km, quality_flag, quality_reasons,
       review_status, closed, energy_kwh
from observed_trips where not is_simulated order by end_time desc limit 30;
```

Query 1 empty → screenshots weren't production. Query 2 has no odometer rows → webhook subscription. Query 3 flat → odometer not moving. Query 3 moves but query 4 empty → hook failure (catch-up: `POST /api/v1/observed-trips/recompute` with `"full": true`, signed in as you). Query 4 rows in `needs_review` → legs held for review. Also search Render/Sentry logs for `ingest_hook_failed` and `observed_trips_inferred`.

**"Placeholders" on Dashboard/Garage** are display gaps, not missing data: Garage chips list capability names with no values; `cable_connected` and `charging_status_detail` are stored but not returned by the state API; the demo seed stores raw Smartcar codes; charging power and charge limit are not offered by Smartcar for the 2026 bZ. → P7-F5, P7-F8.

**Other Smartcar signals for the bZ** (from Smartcar's public compatibility data; your plan's entitlements unverified): no new permission needed for `charge-timetocomplete`, charge-port flap, charge timers, nominal capacity. New permission + reconnect for location, tires, speed, climate, security. Not offered: wattage, voltage, amperage, charge records, charge limit, battery and outside temperature. → P7-D9.

**Production results (2026-12-03, queries run by you).** The bZ is connected since 2026-11-21 and reports every ~10 min while driving, then nothing while parked (gaps of hours). 28 legs exist, all `low` / `needs_review`, almost all `soc_missing` + `start_time_bounded`, so Analytics totals skip them. Cause (reproduced locally): legs share a boundary odometer reading and `inference.py` only accepts a SoC reading stamped at exactly that moment, but the bZ stamps each signal separately (seconds to minutes apart); and parked, non-charging hours count as SoC staleness. Fix: P7-F10. `charge-timetocomplete` had 0 values in 94 deliveries, so P7-F5 adds it only if it ever has a value while charging. **For P7-D6:** with this cadence, an age threshold flags a parked car as stale most of the day; proposed rule: parked and not charging = up to date as of its last report; staleness applies only while driving or charging.

**Cadence side findings (from R1):** a 25-min stale threshold would still flag a normal car (→ P7-D6 waits for M-02), and `high_max_soc_age_minutes` = 15 means almost no leg can rate `high` (retune with P7-D6).

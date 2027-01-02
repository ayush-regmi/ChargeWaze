# Phase 7 — Brand, theme and page polish (Notion backlog)

Status: **Round 1 merged and deployed 2026-12-04 (close-out P7-F9, #107); round 2 (§8) merged 2026-12-05, close-out P7-F20 in review; P7-D6 waits on M-02.** Approved 2026-12-02; W0 merged 2026-12-03 (#92, #93); W1 merged and deployed 2026-12-04 (#94–#96, #99–#105); W2 close-out (P7-F9) #107; round 2: #108–#117 · Baseline: `main` at `d9fcc0b` (#91 merged) · Source: the ChargeWaze **Backlog** board in Notion (13 items "Not started" on 2026-12-02; all 13 set to "In progress" by P7-F9 for your review)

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
| P7-F11 | merged 2026-12-04 | `feature/phase7-auth-landing-tweaks` / #108 | From the unchecked Notion items (Landing Page, Authentication). One session using subagents: landing tabs ordered Analytics → Trip planner → Charging; phone-sized screenshots on the auth pages, Charging on sign-up and Trip planner on sign-in, with a narrower showcase column. Privacy: DC / DC → New York only. Ports 3200/8865/54499. "Start for free" → Sign up confirmed by the user, no change. CI green; coordinator checked the screenshots (DC only). Notion: items checked with #108, pages stay In progress. |
| P7-F12 | merged 2026-12-04 | `feature/phase7-tesla-demo-primary` / #109 | User request: Tesla Model Y becomes the demo's primary car with the rich history (legs, backtests, driven plan); bZ becomes the second car. Re-takes the landing `analytics-*` (Tesla, simulated-data banner hidden) and `car-*` shots from the new seed. Owns `seed_demo.py` + tests + those images; `screens.ts` stays with #108. Ports 3300/8965/54599. Deployed; production demo reseeded 2026-12-04 18:08 UTC (manual `demo-reseed.yml` run); live Dashboard and Analytics open on the Model Y. CI green; merges cleanly with #108 (both touch `landing.test.tsx`). |
| P7-F13 | merged 2026-12-04 | `feature/phase7-shell-navigation` / #111 | Shell & navigation, §8.4. Trips group with Saved plans + new Drive history page, glossary in engineering-guidelines, larger phone tab bar, `title.template`, plain app background. Unblocks W3b. |
| P7-F14 | merged 2026-12-04 | `feature/phase7-landing-v2` / #113 | Landing v2, §8.4. CI green, mergeable; screenshots checked (DC/NY only). Example trip: 229 mi · 1 stop · 4 h 57 min. Screenshots show pre-F17 planner wording; re-take in F20. |
| P7-F15 | merged 2026-12-04 | `feature/phase7-auth-recovery` / #110 | Auth & password recovery, §8.4. CI green; coordinator reviewed callback (OTP type allow-list, `safeNextPath`), demo refusal, neutral reset message. Demo-link placement under the sign-in heading waits for F16's `variant="link"` (one-line follow-up). `proxy.ts` condition conflicts with F16: second to merge keeps both. Needs M-20 after merge. |
| P7-F16 | merged 2026-12-04 | `fix/phase7-demo-reliability` / #112 | Demo reliability, §8.4. Cause: `/dashboard` Vercel function waits on Render free-plan cold start (27.5 s `/health`). Fix: wake `/health` on mount, wait in the browser, slow/timeout UX, public `/sample-trip`, `DemoSignIn variant="link"`. Rebased on main (e02aae4, MERGEABLE, CI green); Codex P2s fixed (readable `res.ok` only; sign-in error short-circuits the wake wait); sample trip matches #113 (229 mi, 1 stop). |
| P7-D11 follow-up | merged 2026-12-05 | `fix/signin-demo-link` / #114 | CI green (incl. Playwright). Coordinator: `DemoSignIn variant="link"` under the sign-in heading; sign-up keeps the callout. |
| P7-F17 | merged 2026-12-05 | `feature/phase7-planner-results` / #116 | Ready: 3d527b6, CI green; Codex P2 fixed (names the charge-to limit, offers "Raise your charge limit"); over-100% stretches drop "Change starting charge". P7-D14: no brand icons (Apple forbids; Google needs approval). Follow-up: trip-detail map phone height (F18 left it to F17); done in F20. |
| P7-F18 | merged 2026-12-05 | `feature/phase7-chargers-maps` / #117 | Ready: 022ad59, CI green, Codex no findings. Chargers naming, "Matches your filters" cards, neutral pins + legend, back-navigation keeps the search area, station-page directions map, taller phone maps. e2e fixtures reuse the Frederick city-centre point (no address). Follow-up: list cards could reuse F17's station-name formatter; done in F20. |
| P7-F19 | merged 2026-12-05 | `feature/phase7-dashboard-location` / #115 | Ready: 2 Codex P2s fixed in 1bd8eb1 (exclusive blocked state; failure message in the ask card), CI green, merges cleanly with #114/#116. Dashboard & location, §8.4. |
| P7-F20 | PR open 2026-12-05 | `docs/phase7-round2-closeout` / this PR | Round-2 close-out: this board, roadmap, trip-detail map phone height, charger names on cards and the station page via the shared `lib/station-name.ts`, landing `planner-*`/`charging-*` and README screenshots re-taken (Tesla demo, DC/NY only), Notion round-2 items checked (never Done). |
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

## 8. Round 2 (W3): Notion backlog, 2026-12-04

The Notion board as of 2026-12-04 19:40 UTC: 13 pages In progress, 3 Not started (Current Location, Mobile View, Trip Planner and charger search). Many items come from outside UX reviews you pasted in. Every unchecked to-do is mapped below. "In app theme selection", "Garage", "Analytics" and "Profile" have no open items.

### 8.1 Backlog → features

| Notion page | Open item (short) | Feature |
|---|---|---|
| Landing Page | Tab order back to **Trip planner → Charging → Analytics**, Trip planner selected by default (reverts #108's order) | F14 |
| Landing Page | Hero heading "Know where to charge on your next EV trip." | F14 |
| Landing Page | First screen: drop the second logo, move the open-source pill down, show an example result ("Washington, DC → New York, NY · 1 stop · 4 h 47 min", from real demo numbers) | F14 |
| Landing Page | Mobile preview: phone-specific crops at 390 px, desktop view still expandable | F14 |
| Landing Page | Preview captions and feature headings in plain language; provider names (AFDC…) in a source note | F14 |
| Landing Page | One source link + personal footer "Built by Ayush Regmi · GitHub · LinkedIn"; "I'm looking for software engineering opportunities" replaces "Recruit me" | F14 |
| Landing Page | Page-specific browser titles + a real meta description | F13 |
| Authentication | "Explore the demo without an account" right under the sign-in heading | F15 |
| Authentication | Example email + `••••••••` placeholders (sign-in and sign-up) | F15 |
| Authentication | Sign-up copy "See how much battery each drive uses."; show the 8-character rule up front; "Creating account…" / "Signing in…" | F15 |
| Authentication | Sign-in: drop "Use your email and password or a social provider"; **Forgot password?** link + working password recovery | F15 |
| Background and design | Grid background only on the landing hero and vehicle presentation; plain behind charts, tables, forms | F13 |
| Background and design | Sentence-case labels everywhere (glossary P7-D10) | F13 (nav) + each page's owner |
| Dashboard | Freshness threshold (P7-D6) | blocked on M-02 (you) |
| Dashboard | One "Last vehicle update · Dec 3, 6:00 PM" line; only older signals show their own time; exact times in details | F19 |
| Trip planner + Trip Planner and charger search | Google Maps / Apple Maps icons on the two buttons (you asked again; use official assets within each brand's rules) | F17 |
| Trip Planner and charger search | Route cards named by road ("Via I-95 and the New Jersey Turnpike"), A/B as small map labels, no duplicate road names | F17 |
| Trip Planner and charger search | "…within 1.9 mi of this route"; recommended stop count more prominent | F17 |
| Trip Planner and charger search | "Extra time at stops", "Adjust plan", "Open directions"; breakdown under total time | F17 |
| Trip Planner and charger search | "Starting battery · 67% · Edit" beside the summary, "Entered manually" vs "Reported by vehicle" (API already sends `starting_soc_source`) | F17 |
| Trip Planner and charger search | Infeasible copy "This route would take you below your 15% minimum." + the affected stretch (`limiting_segment`, already in the API) + actions | F17 |
| Trip Planner and charger search | Stop names "Tesla Supercharger · New Castle Avenue" / "New Castle, DE · NACS · 250 kW" | F17 |
| Trip Planner and charger search | Station card leads with "Matches your filters · 2 CCS1 ports, up to 200 kW"; other plugs below | F18 |
| Trip Planner and charger search | Neutral/brand station pins; green only for reported availability, or a legend | F18 |
| Trip Planner and charger search | **Bug:** back from a station page, the Chargers map shows the whole US instead of the searched place | F18 |
| Chargers | Name the destination **Chargers**, the action **Find chargers**; keep "Charging status" for the car reading | F13 (nav) + F18 (page) + F19 (dashboard action) |
| Chargers | Station page: a map with directions from your location to the station | F18 |
| Maps | Taller map on phones, every page | F18 |
| Saved Trip | A **Trips** nav entry with **Saved plans** and **Drive history** under it; "Plan a trip" stays the action | F13 |
| Mobile View | Bottom-nav labels bigger than 10 px; short labels | F13 |
| Current Location | Ask for location when it isn't granted yet; remember once it is | F19 |
| Demo Mode | "Opening the demo…" then HTTP 504: diagnose, then a timeout message, **Try again** and **View sample trip** | F16 |

### 8.2 Decisions

| ID | Decision (proposed; the owning session confirms in its plan) |
|---|---|
| P7-D10 | **Glossary, sentence case.** Nav: Dashboard · Trips (Plan a trip, Saved plans, Drive history) · Chargers · Garage · Analytics · Profile; phone labels can be shorter (e.g. Plan, Chargers, Trips). Actions: View vehicle, Find chargers, Plan a trip, Save trip, Adjust plan, Open directions. "Charging status" only for the car's reading. "My Garage" → "Garage", "Observed drives" → "Drive history". F13 owns nav and page titles; every other session applies the glossary in its own files. |
| P7-D11 | **Demo link on auth pages.** Sign-in gets "Explore the demo without an account" under the heading (the review's ask). Sign-up keeps the demo at the bottom, as you asked in #99. Say if you want it on top for both. |
| P7-D12 | **Password recovery** uses Supabase's built-in reset email: `/forgot-password` sends it, the link returns through `/auth/callback` to `/reset-password`, which sets the new password. No API or DB change. **Your step:** add the reset URL to Supabase Auth → URL configuration, and check the reset email template (new manual check M-20). The demo account can't reset its password. |
| P7-D13 | **Landing tab order** is Trip planner → Charging → Analytics with Trip planner selected, per your Notion edit; supersedes #108's Analytics-first. |
| P7-D14 | **Map app logos.** Use the official Google Maps and Apple Maps icons on "Open in…" buttons, as their brand guidelines allow for linking out. If a guideline forbids it, the session stops and reports instead of shipping it. |
| P7-D15 | **Landing buttons for visitors** (2026-12-30; supersedes P7-D7's "Start for free" and "Get a demo"). The landing page's main button is **Explore demo** and the second is **View sample trip**. **Sign up** leaves the header because accounts are invite-only; the page stays, linked from Sign in, and says so. Copy no longer promises the battery never drops below the reserve: plans rest on estimated energy use. |

### 8.3 Waves

Each wave runs at most 4 sessions, each with its own worktree, branch and PR, with no file overlap inside a wave.

| Wave | Features | Why this order |
|---|---|---|
| W3a | **F13** shell & navigation · **F14** landing v2 · **F15** auth & password recovery · **F16** demo reliability | Disjoint files. F13 sets the glossary in nav/titles first, so W3b's page copy lands on the new shell. |
| W3b (after F13 merges) | **F17** trip planner results · **F18** chargers & maps · **F19** dashboard & location | All three render inside the shell and use the glossary; F18 and F17 split `components/trips/*` vs `components/map/*` + `components/stations/*`. |
| W3c | **F20** close-out: README screenshots (Tesla, sentence case), roadmap, this board, Notion | Needs everything merged. |

### 8.4 Features and ownership

| Feature | Scope | Owns | Ports |
|---|---|---|---|
| P7-F13 Shell & navigation | Trips entry with Saved plans / Drive history (route pages only; don't move `_components`), Chargers label, glossary in nav, bottom-nav label size, page titles (`title.template` + per-page `metadata`), meta description, grid only on landing/auth/hero (plain app background) | `lib/nav.ts`, `components/nav/*`, `app/(app)/layout.tsx`, `app/layout.tsx`, `app/globals.css` (grid only), the `metadata` export of each `page.tsx`, new route files under `app/(app)/trips/` | 3200/8865/54499 |
| P7-F14 Landing v2 | Everything under "Landing Page" except titles; new mobile crops + desktop expand; screenshots from the Tesla demo, DC/NY only | `components/landing/*` except `demo-button.tsx`, `app/page.tsx` (body, not `metadata`), `public/landing/*`, landing tests | 3300/8965/54599 |
| P7-F15 Auth & recovery | Everything under "Authentication"; P7-D12 flow | `components/auth/*`, `app/(auth)/*` (incl. new forgot/reset pages), `app/auth/callback/*`, auth tests | 3400/9065/54699 |
| P7-F16 Demo reliability | Find the 504's cause (Render cold start vs Vercel function timeout vs Supabase); fix or pre-warm; timeout UX with Try again + View sample trip (a public, static sample-trip page) | `components/demo/*`, `components/landing/demo-button.tsx`, the new sample-trip route, any keep-warm workflow; asks before touching API code | 3500/9165/54799 |
| P7-F17 Trip planner results | Every planner item in 8.1 + Maps logos + glossary on planner/saved/drive-history copy | `app/(app)/trips/_components/*`, `components/trips/*` | 3200 set |
| P7-F18 Chargers & maps | Station card, pins/legend, back-navigation bug, station-page directions map, phone map height everywhere, Chargers page copy | `app/(app)/charging/*`, `components/stations/*`, `components/map/*` | 3300 set |
| P7-F19 Dashboard & location | Timestamp consolidation, location permission prompt + remember, dashboard/garage glossary; P7-D6 too if M-02 is done | `components/dashboard/*`, `app/(app)/dashboard/*`, `components/places/*`, Garage heading only | 3400 set |

Hotspot rules from §5 still apply, with these changes. In W3a, F13 owns `components/nav/*`, `app/(app)/layout.tsx` and the grid in `globals.css`. `components/map/*` belongs to F18 in W3b.

### 8.5 Still yours

- **M-02:** telemetry cadence, which unblocks P7-D6 (the Dashboard freshness threshold).
- **M-20 (new):** Supabase password-reset setup, after F15 merges.
- Mark M-19 passed in `docs/manual-test-log.md`.
- P3-F9 after M-03…M-06.
- Dependabot #97 and #98. ESLint 10 (#106/#64) is still blocked upstream.

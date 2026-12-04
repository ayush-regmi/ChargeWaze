# ADR 0014: Brand palette roles and a light-default, class-based theme

- Status: accepted
- Date: 2026-12-02
- Deciders: project owner (Phase 7 decisions P7-D1, P7-D2, P7-D5)
- Supersedes: the "monochrome, color for meaning only" rule in [`engineering-guidelines.md`](../engineering-guidelines.md#ui-design) (not an ADR)
- Superseded by: —

## Context

Through Phase 6 the web app was monochrome: black, white and grays, with color only for status, chart series and the map. Dark mode followed the OS (`prefers-color-scheme`), and there was no way to choose a theme in the app.

The Phase 7 backlog asks for a brand: a purple/green/black/white palette ("Color Coding"), a Dub-like light page with a faint grid ("Background"), light as the default theme, and a theme setting on Profile ("In app theme selection"). See [`phase7_plan.md`](../phase7_plan.md) §1–2.

Constraints:

- `next.config.ts` enables `cacheComponents` (partial prerendering). The root layout is part of every route's static shell; reading `cookies()` there fails the build ("uncached data accessed outside of `<Suspense>`") unless every route is made blocking.
- The demo account is read-only on the API (ADR 0012), so a theme preference stored in the database wouldn't work there.
- Signed-out pages (sign in, sign up, the future landing page) need the theme too.

## Decision

**Palette roles (P7-D1).** We will give each color one job:

| Role | Token | Used for |
|---|---|---|
| Brand (purple) | `primary` / `primary-foreground`; fixed `brand` / `brand-foreground` for the logo | Primary buttons, links, logo, the user's saved things (`Badge tone="brand"`), the map route and plan stops, Refresh, the active nav item |
| Live / good (green) | `success` / `success-foreground` | My location, charging, data up to date, Accept (`Button variant="success"`) |
| Destructive (red) | `destructive` / `destructive-foreground` | Disconnect, Sign out, Delete (solid `Button variant="destructive"`), errors |
| Status | `warning`, `info` | Feedback and badges only |
| Surfaces | `background`, `card`, `muted`, `accent`, `border`, … | Black, white and grays |

`primary` is about violet-600 in light mode (white text, 5.7:1) and about violet-400 in dark mode (near-black text), so purple text links stay readable on both. `brand` stays violet-600 in both themes so the mark matches the site icon. Solid `success` and `destructive` fills get their own foreground tokens for the same reason.

**Background.** A `bg-grid` utility draws a faint 48 px grid that fades out down the page plus a soft purple glow at the top, on a pseudo-element behind the content. The app shell's content column and the auth layout use it. *Amended 2026-12-04 (P7-F13): the signed-in app shell now uses the plain background; the grid stays on the landing and auth pages, where it doesn't compete with charts, tables and forms.*

**Theme (P7-D2).** Light is the default for everyone. Dark mode is a `.dark` class on `<html>` (Tailwind `@custom-variant dark`), never the OS media query directly. The choice (`light` / `dark` / `system`) is stored in a browser cookie, `cw-theme`, for one year, set by a server action (`components/theme/theme-actions.ts`). A small inline `<head>` script in the root layout reads the cookie and sets the class before first paint, so there's no flash; for `system` it follows the OS while the page is open. No database column, no migration, and it works for the demo account and signed-out pages.

We don't read the cookie server-side in the root layout, as first planned: with `cacheComponents` that would make every route blocking and lose the static shells. The inline script gives the same "no flash" result. The cookie isn't `httpOnly` so the script can read it; it holds only `light`, `dark` or `system`, and the script only compares it against those values.

**Map (P7-D5).** The map uses Mapbox Standard with `theme: "faded"`, `lightPreset` `day` or `night` following the `.dark` class (switching live), and Mapbox's own POI labels hidden. Runtime config only; no Mapbox Studio style to maintain.

## Consequences

- Components use tokens only and need no `dark:` color overrides; the tokens switch with the class.
- Every existing `bg-primary` element turns purple without code changes (buttons, logo, selected filter chips, plan step numbers, Analytics actions). That is intended.
- The theme can't follow a user across browsers. Acceptable for a display preference; revisit if users ask (a `users.theme` column read by the Profile page would be the next step).
- The inline script is the one place theme logic runs before React. It's unit-tested (`tests/theme.test.tsx`) by running the exact string.
- Map colors are hex constants in `components/map/map-view.tsx` (`mapPalette`), because Mapbox can't read CSS variables; they must be kept in step with `globals.css` by hand.
- Mapbox Standard loads more than `light-v11` (3D buildings, landmark models). If map load time becomes a problem, turn off `show3dObjects` in `basemapConfig`.

## Alternatives considered

- **Keep monochrome.** Rejected by the owner; the backlog asks for a brand.
- **Read the cookie in the root layout and set `class` server-side.** Fails the build under `cacheComponents`; `export const instant = false` on the root layout would fix that by making every route blocking, giving up partial prerendering everywhere. Not worth it for a theme class.
- **Store the theme in the database.** Doesn't work for the read-only demo or signed-out pages, and needs a migration and an API change.
- **`next-themes`.** Does the same thing (inline script plus storage) but adds a dependency and stores in `localStorage`, which the server can't see if we later need it there.
- **A custom Mapbox Studio style.** More control, but a second artifact to maintain; the Standard style's runtime config covers what we need.

## References

- [`phase7_plan.md`](../phase7_plan.md) §2 (P7-D1, P7-D2, P7-D5) and §4 P7-F0.
- Next.js `cacheComponents` and blocking routes: <https://nextjs.org/docs/messages/blocking-prerender-dynamic>
- Tailwind CSS v4 dark mode with a class: <https://tailwindcss.com/docs/dark-mode>
- Mapbox Standard style configuration: <https://docs.mapbox.com/map-styles/standard/guides/>

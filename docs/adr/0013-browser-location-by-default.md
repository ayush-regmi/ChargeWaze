# ADR 0013: Use the browser's location by default once allowed; the map is always shown

- Status: accepted
- Date: 2026-12-02
- Deciders: project lead
- Supersedes: the "There's no default location; the user picks one" part of [phase3_plan.md](../phase3_plan.md) D12 (F6/F7). The rest of D12 (browser geolocation only, no vehicle location) still holds. D12's "no feature stores them" stopped being true in Phase 4: a planned trip stores its start (see Decision).

## Context

Phase 3 D12 made browser geolocation strictly on request: the Charging page and the Trip Planner had a "Use my location" button and no default location, and both pages hid the map until a place was chosen. The Charging page showed an empty box; the planner showed nothing until both ends were set.

The project lead's backlog asks for the opposite on both the real and the demo account: start from the current location without a click, and keep the map on screen all the time.

Browsers ask for location permission the first time a site calls `navigator.geolocation`. Asking as soon as a page opens is a known anti-pattern: Lighthouse flags it, users tend to deny a prompt they didn't ask for, and Safari may ask again on every visit. The Permissions API (`navigator.permissions.query({ name: "geolocation" })`) tells a page whether the user has already allowed, denied or not yet decided, without prompting.

## Decision

We will use the browser's location on page load **only when the user has already allowed it** for the site, and always show the map.

- `useAutoLocate` (`apps/web/components/places/browser-location.ts`) checks the permission on load. `granted`: it reads the position silently and uses it. `prompt`, `denied`, an error, or no Permissions API: nothing happens and the "Use my location" button stays the way in. Pressing it once and allowing it makes every later visit automatic.
- **Charging (Nearby tab):** with no place in the URL, it sets "My location" with `router.replace` (no extra Back step), so nearby stations load on their own. It never replaces a searched place.
- **Trip Planner:** with no start, it fills **From** with "My location". It never replaces a start the user chose.
- It tries at most once per page visit, so a page doesn't keep snapping back to the user's position.
- **Map always on.** Both pages render the map from the start: the whole US (`map-view.tsx`'s default view) until there's a place, then that place. The planner's filters and results still wait for both ends.
- **Rounding.** Every browser position (automatic or from the button) is rounded to 3 decimals, about 110 m, before use. It goes into page URLs, which end up in browser history and in the hosts' request logs; 110 m is plenty for "chargers near me" or a trip start.
- **What's stored.** A nearby-charger search sends the position to our API in the request and nothing keeps it. A planner start from the browser is stored like any other start: `POST /routes/plan` keeps a plan's origin in `planned_trips.origin` (Phase 4), and an unsaved plan is deleted after the retention window (`PRIVACY_UNSAVED_TRIP_DAYS`, 30 days by default). The Profile privacy panel says so.

## Consequences

- **Easier:** a returning user who allowed location once lands on chargers near them, and the planner already has a start.
- **Harder / to watch:**
  - Every Charging visit with location allowed runs one station search (AFDC allows about 1,000 requests an hour per key), and every visit to either page loads the Mapbox map (counts toward Mapbox's monthly map loads).
  - A first-time visitor still has to press the button once; that is deliberate.
  - Positions are about 110 m less precise than before, including for a planner start from the button.

## Alternatives considered

- **Ask for permission as soon as the page opens.** Why not: a prompt nobody asked for is often denied for good, Lighthouse flags it, and Safari may ask on every visit. Reopen if users say the one click is a burden.
- **Remember the last place in the browser (localStorage) instead.** Why not now: it keeps a location on the device that the user didn't ask to keep, and it's stale when they travel.
- **Vehicle location from Smartcar.** Still deferred (D12, Phase 5): it needs the Smartcar location scope and stores location.

## References

- [MDN: Permissions API](https://developer.mozilla.org/docs/Web/API/Permissions_API) and [`Geolocation.getCurrentPosition()`](https://developer.mozilla.org/docs/Web/API/Geolocation/getCurrentPosition)
- [Lighthouse: "Requests the geolocation permission on page load"](https://developer.chrome.com/docs/lighthouse/best-practices/geolocation-on-start)

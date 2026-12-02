/**
 * "Open in Google Maps" / "Open in Apple Maps" links for a planned trip:
 * the origin, every charging stop in order, and the destination, as
 * coordinates. Plain links, so no API key, no billing and no provider terms
 * on our side; the maps app opens with directions filled in and picks its
 * own roads between the points.
 *
 * - Google Maps URLs (developers.google.com/maps/documentation/urls):
 *   `https://www.google.com/maps/dir/?api=1&origin=…&destination=…&waypoints=a|b`.
 *   At most 9 waypoints per link (3 when the link opens in a phone browser
 *   instead of the app), so longer trips are split into parts that chain:
 *   each part starts where the previous one ended.
 * - Apple unified Maps URLs (developer.apple.com/documentation/mapkit/unified-map-urls):
 *   `https://maps.apple.com/directions?source=…&destination=…&waypoint=…&mode=driving`,
 *   one repeated `waypoint` per stop. Opens the app on iOS 18.4 / macOS 15.4
 *   and later, and Apple Maps on the web elsewhere.
 */

export type NavPoint = { lat: number; lon: number };

/** Origin, charging stops in driving order, destination. */
export type NavTrip = { origin: NavPoint; destination: NavPoint; stops: NavPoint[] };

/** Most waypoints one Google Maps link carries (desktop and the app). */
export const GOOGLE_MAX_WAYPOINTS = 9;
/** Most waypoints Google shows when the link opens in a phone browser. */
export const GOOGLE_MOBILE_BROWSER_MAX_WAYPOINTS = 3;

type MaybePoint = { lat: number; lon: number } | null | undefined;
type StopLike = {
  sequence: number;
  station: { location: MaybePoint };
};

function isPoint(p: MaybePoint): p is NavPoint {
  return (
    !!p &&
    Number.isFinite(p.lat) &&
    Number.isFinite(p.lon) &&
    Math.abs(p.lat) <= 90 &&
    Math.abs(p.lon) <= 180
  );
}

/**
 * The trip to hand to a maps app, or `null` when any point is missing:
 * a link that silently skipped a charging stop would be worse than none.
 */
export function navTripFromPlan(
  origin: MaybePoint,
  destination: MaybePoint,
  stops: readonly StopLike[],
): NavTrip | null {
  if (!isPoint(origin) || !isPoint(destination)) return null;
  const ordered = [...stops].sort((a, b) => a.sequence - b.sequence);
  const points: NavPoint[] = [];
  for (const stop of ordered) {
    const at = stop.station.location;
    if (!isPoint(at)) return null;
    points.push({ lat: at.lat, lon: at.lon });
  }
  return {
    origin: { lat: origin.lat, lon: origin.lon },
    destination: { lat: destination.lat, lon: destination.lon },
    stops: points,
  };
}

/** `lat,lon` with 6 decimals (about 10 cm), the form both apps accept. */
export function coord(p: NavPoint): string {
  return `${p.lat.toFixed(6)},${p.lon.toFixed(6)}`;
}

function googleUrl(from: NavPoint, to: NavPoint, via: NavPoint[]): string {
  const q = new URLSearchParams({ api: "1", origin: coord(from), destination: coord(to) });
  if (via.length > 0) q.set("waypoints", via.map(coord).join("|"));
  q.set("travelmode", "driving");
  return `https://www.google.com/maps/dir/?${q.toString()}`;
}

/**
 * One Google Maps link per part. A trip with up to 9 stops is one link;
 * a longer one is split so every stop is kept and each part starts at the
 * previous part's last point.
 */
export function googleMapsLinks(trip: NavTrip): string[] {
  const points = [trip.origin, ...trip.stops, trip.destination];
  const span = GOOGLE_MAX_WAYPOINTS + 1; // points advanced per part
  const links: string[] = [];
  for (let start = 0; start < points.length - 1; ) {
    const end = Math.min(start + span, points.length - 1);
    links.push(googleUrl(points[start], points[end], points.slice(start + 1, end)));
    start = end;
  }
  return links;
}

/** One Apple Maps link with every stop as a repeated `waypoint`. */
export function appleMapsLink(trip: NavTrip): string {
  const q = new URLSearchParams({ source: coord(trip.origin), destination: coord(trip.destination) });
  for (const stop of trip.stops) q.append("waypoint", coord(stop));
  q.set("mode", "driving");
  return `https://maps.apple.com/directions?${q.toString()}`;
}

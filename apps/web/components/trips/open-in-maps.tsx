import { Navigation } from "lucide-react";

import { buttonVariants } from "@/components/ui/button";
import {
  appleMapsLink,
  GOOGLE_MOBILE_BROWSER_MAX_WAYPOINTS,
  googleMapsLinks,
  type NavTrip,
} from "@/lib/navigation-links";
import { cn } from "@/lib/utils";

/**
 * Outline buttons in the brand theme (ADR 0014): purple icon, purple border
 * and tint on hover. Not solid purple: "Save trip" is the view's one primary
 * button.
 *
 * The icon is a neutral navigation arrow, not the Google Maps or Apple Maps
 * marks (P7-D14, rechecked in P7-F17 on 2026-12-04): Apple's trademark
 * guidelines forbid any Apple-owned graphic symbol without a written license,
 * and Google asks third parties to request approval before using a product
 * icon, while allowing a link "with text or a button". So the label names
 * the app instead.
 */
const LINK = cn(
  buttonVariants({ variant: "outline", size: "sm" }),
  "border-primary/30 hover:border-primary/50 hover:bg-primary/10 [&_svg]:text-primary",
);

/**
 * Hands a planned trip to Google Maps or Apple Maps with the origin, every
 * charging stop in order and the destination (`lib/navigation-links.ts`).
 * The details on how the links behave sit behind a toggle, closed by default.
 * Renders nothing without a complete trip.
 */
export function OpenInMaps({ trip }: { trip: NavTrip | null }) {
  if (!trip) return null;
  const google = googleMapsLinks(trip);
  const stops = trip.stops.length;
  return (
    <section aria-labelledby="open-in-maps-title" className="space-y-2" data-testid="open-in-maps">
      <h2 id="open-in-maps-title" className="text-sm font-medium">
        Open directions
      </h2>
      <div className="flex flex-wrap gap-2">
        {google.map((href, i) => (
          <a
            key={href}
            href={href}
            target="_blank"
            rel="noopener noreferrer"
            className={LINK}
            data-testid="open-in-google-maps"
          >
            <Navigation aria-hidden />
            {google.length === 1
              ? "Open in Google Maps"
              : `Google Maps, part ${i + 1} of ${google.length}`}
          </a>
        ))}
        <a
          href={appleMapsLink(trip)}
          target="_blank"
          rel="noopener noreferrer"
          className={LINK}
          data-testid="open-in-apple-maps"
        >
          <Navigation aria-hidden />
          Open in Apple Maps
        </a>
      </div>
      <details className="text-xs text-muted-foreground" data-testid="open-in-maps-details">
        <summary className="w-fit cursor-pointer font-medium text-foreground">
          How these links work
        </summary>
        <p className="mt-1">
          {stops === 0
            ? "Opens directions from your start to your destination."
            : `Opens directions with your ${stops} charging ${stops === 1 ? "stop" : "stops"} in order.`}{" "}
          Each stop is a pin at the charger; Google may label it with a nearby place&apos;s name.
          The maps app picks its own roads between stops, so times may differ from this plan.
          {google.length > 1
            ? " Google Maps takes 9 stops per link, so the trip is split into parts; each starts where the last one ends."
            : ""}
          {stops > GOOGLE_MOBILE_BROWSER_MAX_WAYPOINTS
            ? ` On a phone without the Google Maps app, Google shows only the first ${GOOGLE_MOBILE_BROWSER_MAX_WAYPOINTS} stops.`
            : ""}{" "}
          Apple Maps opens in the app on iOS 18.4 and macOS 15.4 or later, and on the web
          elsewhere.
        </p>
      </details>
    </section>
  );
}

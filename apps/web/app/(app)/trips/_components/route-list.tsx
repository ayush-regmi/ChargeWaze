"use client";

import { routeHeadlines } from "@/components/trips/route-names";
import { formatDistanceText } from "@/lib/geo-format";
import type { UnitSystem } from "@/lib/units";
import { cn } from "@/lib/utils";

import type { DirectionsRoute } from "./actions";

/** "A" for index 0, "B" for 1, … */
export function routeLetter(index: number): string {
  return String.fromCharCode(65 + index);
}

/** "Route A" for index 0, "Route B" for 1, … */
export function routeLabel(index: number): string {
  return `Route ${routeLetter(index)}`;
}

/** "8 h 35 min", "45 min". */
export function formatDuration(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return "";
  const totalMin = Math.round(seconds / 60);
  const h = Math.floor(totalMin / 60);
  const m = totalMin % 60;
  if (h === 0) return `${m} min`;
  return m === 0 ? `${h} h` : `${h} h ${m} min`;
}

/** The `index` of the shortest route by distance, or null with fewer than two routes. */
export function shortestRouteIndex(routes: readonly Pick<DirectionsRoute, "index" | "distance_m">[]): number | null {
  if (routes.length < 2) return null;
  return routes.reduce((best, r) => (r.distance_m < best.distance_m ? r : best)).index;
}

/** Per-route station summary shown in the route row. */
export type RouteStationsSummary =
  | { status: "loading" }
  | { status: "error" }
  | { status: "ok"; count: number; truncated: boolean };

/**
 * "12 compatible chargers within 1.9 mi of this route". With a vehicle only
 * compatible stations are counted; without one there is nothing to check
 * against.
 */
export function chargersText(
  summary: RouteStationsSummary | undefined,
  options: { hasVehicle: boolean; corridorText: string },
): string {
  if (!summary || summary.status === "loading") return "Finding chargers…";
  if (summary.status === "error") return "Chargers unavailable";
  const noun = summary.count === 1 ? "charger" : "chargers";
  const kind = options.hasVehicle ? `compatible ${noun}` : noun;
  return `${summary.count}${summary.truncated ? "+" : ""} ${kind} within ${options.corridorText} of this route`;
}

/** The outcome of a charging plan on one route, for its card. */
export type RoutePlanSummary = { status: "feasible"; stops: number } | { status: "infeasible" };

/** "1 recommended stop", "No charging needed", "No plan works on this route". */
export function recommendedStopsText(plan: RoutePlanSummary): string {
  if (plan.status === "infeasible") return "No plan works on this route";
  if (plan.stops === 0) return "No charging needed";
  return `${plan.stops} recommended ${plan.stops === 1 ? "stop" : "stops"}`;
}

/**
 * The routes from `POST /routes/directions`, best first, as a single-select
 * list. Each card leads with the roads that set it apart ("Via I-95 and the
 * New Jersey Turnpike", P7-F17); the letter is a small identifier matching
 * the map. Once a route has a charging plan, its recommended stop count is
 * the card's most prominent number, above the charger count.
 */
export function RouteList({
  routes,
  selectedIndex,
  onSelect,
  units,
  summaries,
  plans = {},
  hasVehicle,
  corridorText,
}: {
  routes: readonly DirectionsRoute[];
  selectedIndex: number;
  onSelect: (index: number) => void;
  units: UnitSystem;
  summaries: Readonly<Record<number, RouteStationsSummary>>;
  plans?: Readonly<Record<number, RoutePlanSummary>>;
  hasVehicle: boolean;
  corridorText: string;
}) {
  const shortest = shortestRouteIndex(routes);
  const headlines = routeHeadlines(routes.map((r) => r.summary));
  return (
    <ul aria-label="Routes" className="space-y-2">
      {routes.map((route, i) => {
        const selected = route.index === selectedIndex;
        const crossings = route.countries.length > 1 ? route.countries.join(" → ") : null;
        const headline = headlines[i];
        const plan = plans[route.index];
        return (
          <li key={route.index}>
            <button
              type="button"
              aria-pressed={selected}
              data-route-index={route.index}
              onClick={() => onSelect(route.index)}
              className={cn(
                "w-full space-y-1 rounded-lg border bg-background p-3 text-left",
                selected
                  ? "border-foreground ring-2 ring-foreground/10"
                  : "border-border hover:border-foreground/20",
              )}
            >
              <span className="flex items-start gap-2">
                <span
                  aria-hidden
                  className="mt-0.5 inline-flex size-5 shrink-0 items-center justify-center rounded border border-border text-[0.6875rem] font-semibold text-muted-foreground"
                >
                  {routeLetter(route.index)}
                </span>
                <span className="min-w-0 flex-1 text-sm font-semibold" data-testid="route-headline">
                  <span className="sr-only">{routeLabel(route.index)}: </span>
                  {headline ?? <span aria-hidden>{routeLabel(route.index)}</span>}
                </span>
                {route.index === shortest ? (
                  <span className="shrink-0 rounded-md bg-success/10 px-1.5 py-0.5 text-xs font-medium text-success">
                    Shortest
                  </span>
                ) : null}
              </span>
              <span className="block pl-7 text-sm text-foreground">
                {formatDistanceText(route.distance_m / 1000, units)} ·{" "}
                {formatDuration(route.duration_s)}
                {crossings ? (
                  <span className="text-muted-foreground"> · {crossings}</span>
                ) : null}
              </span>
              {plan ? (
                <span
                  className={cn(
                    "block pl-7 text-base font-semibold",
                    plan.status === "infeasible" ? "text-destructive" : "text-primary",
                  )}
                  data-testid="route-recommended-stops"
                >
                  {recommendedStopsText(plan)}
                </span>
              ) : null}
              <span
                className="block pl-7 text-xs text-muted-foreground"
                data-testid="route-chargers"
              >
                {chargersText(summaries[route.index], { hasVehicle, corridorText })}
              </span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}

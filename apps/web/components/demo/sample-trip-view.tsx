import { BatteryCharging, Flag, MapPin } from "lucide-react";

import { formatMinutes } from "@/components/trips/plan-payload";

import type { SampleTrip } from "./sample-trip";

const SHOT_WIDTH = 1440;
const SHOT_HEIGHT = 900;

function shot(theme: "light" | "dark", width: 1440 | 2880) {
  return `/landing/planner-${theme}-${width}.webp`;
}

/**
 * The sample trip (P7-F16): route summary, charging stops and arrival
 * battery from a static snapshot, beside the planner screenshot of the same
 * plan. Server-rendered from props only; it never calls the API.
 */
export function SampleTripView({ trip }: { trip: SampleTrip }) {
  const rows: [string, string][] = [
    ["Distance", `${trip.route.distance_mi} mi`],
    ["Driving", formatMinutes(trip.route.driving_min) ?? "—"],
    ["Charging", formatMinutes(trip.charging_min) ?? "—"],
    ["Detours (estimate)", formatMinutes(trip.detour_min) ?? "—"],
    ["Stop overhead", formatMinutes(trip.stop_overhead_min) ?? "—"],
  ];
  const stops = trip.stops.length;

  return (
    <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_380px] lg:items-start">
      <figure className="order-last lg:order-first">
        {(["light", "dark"] as const).map((theme) => (
          // eslint-disable-next-line @next/next/no-img-element -- pre-optimized static derivatives
          <img
            key={theme}
            src={shot(theme, 1440)}
            srcSet={`${shot(theme, 1440)} 1440w, ${shot(theme, 2880)} 2880w`}
            sizes="(min-width: 1024px) 720px, 92vw"
            width={SHOT_WIDTH}
            height={SHOT_HEIGHT}
            alt={`The trip planner with this plan: the route from ${trip.origin} to ${trip.destination} on a map, its charging ${stops === 1 ? "stop" : "stops"} marked.`}
            decoding="async"
            data-theme-image={theme}
            className={
              theme === "light"
                ? "block h-auto w-full rounded-xl border border-border dark:hidden"
                : "hidden h-auto w-full rounded-xl border border-border dark:block"
            }
          />
        ))}
        <figcaption className="mt-2 text-xs text-muted-foreground">
          The same plan in the trip planner.
        </figcaption>
      </figure>

      <div className="space-y-4">
        <section
          aria-labelledby="sample-summary-title"
          className="space-y-3 rounded-lg border border-success/30 bg-success/10 p-4"
        >
          <h2 id="sample-summary-title" className="font-semibold text-success">
            {stops} charging {stops === 1 ? "stop" : "stops"} · arrive with{" "}
            {trip.arrival_soc_pct}%
          </h2>
          <p className="text-sm text-muted-foreground">
            {trip.route.name} via {trip.route.via}. Leaves with{" "}
            {trip.start_soc_pct}%.
          </p>
          <dl className="space-y-1.5 text-sm">
            {rows.map(([label, value]) => (
              <div key={label} className="flex justify-between gap-4">
                <dt className="text-muted-foreground">{label}</dt>
                <dd className="tabular-nums">{value}</dd>
              </div>
            ))}
            <div className="flex justify-between gap-4 font-semibold">
              <dt>Total time</dt>
              <dd className="tabular-nums">{formatMinutes(trip.total_min)}</dd>
            </div>
          </dl>
        </section>

        <section aria-labelledby="sample-stops-title" className="space-y-2">
          <h2 id="sample-stops-title" className="text-sm font-semibold">
            Charging stops
          </h2>
          <ol className="divide-y divide-border rounded-lg border border-border bg-background">
            <li className="flex items-start gap-3 p-3 text-sm">
              <MapPin aria-hidden className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
              <div>
                <p className="font-medium">{trip.origin}</p>
                <p className="text-muted-foreground">Leave with {trip.start_soc_pct}%</p>
              </div>
            </li>
            {trip.stops.map((stop, i) => (
              <li key={stop.name} className="flex items-start gap-3 p-3 text-sm">
                <span
                  aria-hidden
                  className="flex size-5 shrink-0 items-center justify-center rounded-full bg-primary text-xs font-semibold text-primary-foreground"
                >
                  {i + 1}
                </span>
                <div className="min-w-0 space-y-0.5">
                  <p className="font-medium">{stop.name}</p>
                  <p className="text-muted-foreground">
                    {stop.network} · {stop.connector} · {stop.power_kw} kW
                  </p>
                  <p className="flex items-center gap-1">
                    <BatteryCharging aria-hidden className="size-4 text-success" />
                    {stop.arrive_soc_pct}% → {stop.depart_soc_pct}% · charge{" "}
                    {formatMinutes(stop.charge_min)}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {stop.mile} mi along the route
                  </p>
                </div>
              </li>
            ))}
            <li className="flex items-start gap-3 p-3 text-sm">
              <Flag aria-hidden className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
              <div>
                <p className="font-medium">{trip.destination}</p>
                <p className="text-muted-foreground">
                  Arrive with {trip.arrival_soc_pct}%
                </p>
              </div>
            </li>
          </ol>
        </section>
      </div>
    </div>
  );
}

import { ArrowRight, BatteryMedium, PlugZap } from "lucide-react";

/**
 * A planner result in words, readable in the first screen (P7-F14). The
 * figures are the demo's own plan: the Tesla Model Y from Washington, DC to
 * New York, NY on Route A, starting at its seeded 65% (re-measured on
 * chargewaze.vercel.app on 2026-12-05, as in planner-*.webp). Driving time
 * follows Mapbox's live traffic, so it's the figure from the same plan the
 * screenshots show. If the demo seed or the planner changes, re-measure them.
 */
export const EXAMPLE_TRIP = {
  from: "Washington, DC",
  to: "New York, NY",
  distance: "229 mi",
  stops: "1 stop",
  total: "4 h 30 min",
  stop: {
    name: "Clara Barton Service Area",
    charge: "22% → 56%",
    minutes: "10 min",
  },
  arrival: "16%",
  start: "65%",
} as const;

export function ExampleTrip() {
  const t = EXAMPLE_TRIP;
  return (
    <figure
      aria-labelledby="example-trip-title"
      className="w-full max-w-xl rounded-xl border border-border bg-card text-left"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 border-b border-border px-4 py-3">
        <p id="example-trip-title" className="flex items-center gap-1.5 text-sm font-semibold">
          {t.from}
          <ArrowRight aria-hidden className="size-3.5 text-muted-foreground" />
          <span className="sr-only"> to </span>
          {t.to}
        </p>
        <p className="text-sm text-muted-foreground tabular-nums">
          {t.distance} · {t.stops} · <span className="font-medium text-foreground">{t.total}</span>
        </p>
      </div>
      <ul className="grid gap-2 px-4 py-3 text-sm sm:grid-cols-[1fr_auto] sm:items-center">
        <li className="flex items-start gap-2">
          <PlugZap aria-hidden className="mt-0.5 size-4 shrink-0 text-success" />
          <span>
            Charge {t.stop.minutes} at <span className="font-medium">{t.stop.name}</span>,{" "}
            <span className="whitespace-nowrap tabular-nums">{t.stop.charge}</span>
          </span>
        </li>
        <li className="flex items-center gap-2">
          <BatteryMedium aria-hidden className="size-4 shrink-0 text-muted-foreground" />
          <span>
            Arrive with <span className="font-medium tabular-nums">{t.arrival}</span>
          </span>
        </li>
      </ul>
      <figcaption className="border-t border-border px-4 py-2 text-xs text-muted-foreground">
        From the demo: a Tesla Model Y starting with {t.start}.
      </figcaption>
    </figure>
  );
}

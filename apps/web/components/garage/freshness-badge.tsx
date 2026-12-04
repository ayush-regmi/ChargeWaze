import { cn } from "@/lib/utils";
import { freshness, type VehicleSummary } from "@/lib/vehicles";

import { LocalTime } from "./local-time";

type Kind = ReturnType<typeof freshness> | "simulated";

const LABELS: Record<Kind, string> = {
  awaiting: "Awaiting first update",
  // Yellow, but not alarming: a parked car goes quiet for hours (P7-R1), so
  // "stale" is often just "parked". The threshold is the API's is_stale flag.
  stale: "Not recent",
  fresh: "Up to date",
  simulated: "Simulated data",
};

const TONES: Record<Kind, string> = {
  awaiting: "bg-info/10 text-info ring-info/30",
  stale: "bg-warning/10 text-warning ring-warning/30",
  // Green = live/good (ADR 0014).
  fresh: "bg-success/10 text-success ring-success/30",
  simulated: "bg-muted text-muted-foreground ring-border",
};

/**
 * Freshness pill plus when data last arrived. Green "Up to date" while the
 * API says the data isn't stale, yellow "Not recent" once it is. The demo
 * account's car never reports live (ADR 0012), so it gets a neutral pill.
 */
export function FreshnessBadge({
  vehicle,
  demo = false,
  showTime = true,
  className,
}: {
  vehicle: Pick<VehicleSummary, "last_state_recorded_at" | "is_stale">;
  demo?: boolean;
  /** Also print "Last update …" next to the pill. */
  showTime?: boolean;
  className?: string;
}) {
  const base = freshness(vehicle);
  const kind: Kind = demo && base === "stale" ? "simulated" : base;
  return (
    <div
      className={cn("flex flex-wrap items-center gap-2 text-sm text-muted-foreground", className)}
    >
      <span
        data-freshness={kind}
        className={cn(
          "inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset",
          TONES[kind],
        )}
      >
        {kind === "fresh" ? (
          <span aria-hidden className="size-1.5 rounded-full bg-success" />
        ) : null}
        {LABELS[kind]}
      </span>
      {showTime && vehicle.last_state_recorded_at ? (
        <span>
          Last update <LocalTime iso={vehicle.last_state_recorded_at} />
        </span>
      ) : null}
    </div>
  );
}

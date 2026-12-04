import { CarFront } from "lucide-react";
import Link from "next/link";

import { VehicleIllustration } from "@/components/dashboard/vehicle-illustration";
import { latestReadings, type Reading } from "@/components/dashboard/vehicle-signals";
import type { UnitSystem } from "@/lib/units";
import { cn } from "@/lib/utils";
import { vehicleTitle, type VehicleState, type VehicleSummary } from "@/lib/vehicles";

import { DisconnectButton } from "./disconnect-button";
import { FreshnessBadge } from "./freshness-badge";
import { PrimaryBadge, SetPrimaryButton } from "./set-primary-button";

const CHIP_TONES: Record<Reading["tone"], string> = {
  neutral: "border-border",
  success: "border-success/30 bg-success/10 text-success",
  destructive: "border-destructive/30 bg-destructive/10 text-destructive",
};

/**
 * The latest value of each signal the car reports, as chips ("Battery 82%",
 * "Cable Plugged in"). Replaces the bare capability names (P7-R1): charging
 * and a plugged-in cable are green, a battery under 30 % is red.
 */
export function ReadingList({
  state,
  supported,
  units,
}: {
  state: Pick<VehicleState, "signals" | "signal_recorded_at"> | null | undefined;
  supported: readonly string[];
  units: UnitSystem;
}) {
  const readings = latestReadings(state, supported, units);
  if (readings.length === 0) {
    return (
      <p className="text-sm text-muted-foreground">
        Readings will appear once the vehicle sends its first update.
      </p>
    );
  }
  return (
    <ul aria-label="Latest readings" className="flex flex-wrap gap-1.5">
      {readings.map((r) => (
        <li
          key={r.code}
          data-signal={r.code}
          data-tone={r.tone}
          className={cn(
            "inline-flex items-baseline gap-1.5 rounded-md border px-2 py-0.5 text-xs",
            CHIP_TONES[r.tone],
          )}
        >
          <span className={r.tone === "neutral" ? "text-muted-foreground" : undefined}>
            {r.label}
          </span>
          {r.value === null ? (
            <span className="text-muted-foreground">No reading yet</span>
          ) : (
            <span className="font-medium tabular-nums">{r.value}</span>
          )}
        </li>
      ))}
    </ul>
  );
}

export function VehicleCard({
  vehicle,
  state,
  units = "imperial",
  isPrimary = false,
  demo = false,
}: {
  vehicle: VehicleSummary;
  /** Its cached state (api §3.5), or null if it couldn't be loaded. */
  state?: VehicleState | null;
  units?: UnitSystem;
  /** True when this is the user's chosen primary vehicle (shown on the Dashboard). */
  isPrimary?: boolean;
  /** The shared demo account (ADR 0012): neutral freshness pill. */
  demo?: boolean;
}) {
  const title = vehicleTitle(vehicle);
  const connected = vehicle.connection_status === "connected";
  return (
    <article
      aria-label={title}
      className="flex flex-col gap-4 rounded-lg border border-border bg-card p-5 transition-colors hover:border-foreground/20 sm:flex-row sm:items-center sm:gap-6"
    >
      <VehicleIllustration
        glow={false}
        sizes="(min-width: 640px) 208px, 160px"
        className={cn("max-w-40 shrink-0 sm:w-52 sm:max-w-52", !connected && "opacity-50")}
      />
      <div className="min-w-0 flex-1 space-y-3">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-base font-semibold tracking-tight">
                <Link
                  href={`/garage/${vehicle.id}`}
                  className="underline-offset-[3px] hover:underline"
                >
                  {title}
                </Link>
              </h2>
              {isPrimary ? <PrimaryBadge /> : null}
            </div>
            <p className="flex items-center gap-1.5 text-sm capitalize text-muted-foreground">
              <span
                aria-hidden
                className={
                  connected
                    ? "size-1.5 rounded-full bg-success"
                    : "size-1.5 rounded-full bg-muted-foreground/40"
                }
              />
              {vehicle.connection_status}
            </p>
          </div>
          {connected ? (
            <div className="flex flex-wrap items-start gap-2">
              {isPrimary ? null : <SetPrimaryButton vehicleId={vehicle.id} />}
              <DisconnectButton vehicleId={vehicle.id} vehicleName={title} />
            </div>
          ) : null}
        </div>
        <FreshnessBadge vehicle={vehicle} demo={demo} />
        <ReadingList state={state} supported={vehicle.supported_signals} units={units} />
      </div>
    </article>
  );
}

export function EmptyGarage() {
  return (
    <div className="flex flex-col items-center rounded-lg border border-dashed border-border px-6 py-14 text-center">
      <span className="mb-3 flex size-10 items-center justify-center rounded-full border border-border">
        <CarFront aria-hidden className="size-5 text-muted-foreground" strokeWidth={1.75} />
      </span>
      <p className="font-medium">No vehicles yet</p>
      <p className="mt-1 text-sm text-muted-foreground">
        Use <span className="font-medium">Add vehicle</span> to connect your EV through Smartcar.
      </p>
    </div>
  );
}

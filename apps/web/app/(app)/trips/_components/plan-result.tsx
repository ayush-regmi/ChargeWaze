"use client";

import { BookmarkCheck } from "lucide-react";
import Link from "next/link";
import { useState, useTransition } from "react";

import { LocalTime } from "@/components/garage/local-time";
import { OpenInMaps } from "@/components/trips/open-in-maps";
import { formatMinutes, formatSoc, INFEASIBLE_TITLES } from "@/components/trips/plan-payload";
import { Button } from "@/components/ui/button";
import { formatDistanceText } from "@/lib/geo-format";
import { saveBrowserTrip } from "@/lib/demo-saved-trips";
import { navTripFromPlan } from "@/lib/navigation-links";
import { networkLabel } from "@/lib/networks";
import { stopSocLabel, type PlanResponse, type PlanStop } from "@/lib/plan-format";
import type { UnitSystem } from "@/lib/units";
import { useIsDemoAccount } from "@/lib/use-demo-account";

import { saveTrip, type SaveTripResult } from "./plan-actions";
import { PlanAssumptions } from "./plan-assumptions";

function StartingCharge({ plan }: { plan: PlanResponse }) {
  return (
    <p className="text-sm text-muted-foreground" data-testid="plan-starting-soc">
      Starting charge {formatSoc(plan.starting_soc)}
      {plan.starting_soc_source === "override" ? (
        " (entered by you)"
      ) : plan.starting_soc_recorded_at ? (
        <>
          {" "}
          (from your car, <LocalTime iso={plan.starting_soc_recorded_at} />)
        </>
      ) : (
        " (from your car)"
      )}
    </p>
  );
}

function InfeasibleNotice({ plan, units }: { plan: PlanResponse; units: UnitSystem }) {
  const reason = plan.reason;
  const seg = reason?.limiting_segment ?? null;
  return (
    <div
      role="alert"
      data-testid="plan-infeasible"
      className="space-y-1.5 rounded-lg border-2 border-destructive/30 bg-destructive/10 p-4 text-sm text-destructive"
    >
      <p className="text-base font-semibold">
        Not feasible{reason ? `: ${INFEASIBLE_TITLES[reason.code] ?? reason.code}` : ""}
      </p>
      <p>{reason?.message ?? "The planner didn't give a reason."}</p>
      {seg ? (
        <p>
          Problem stretch (red on the map): from {formatDistanceText(seg.from_km, units)} to{" "}
          {formatDistanceText(seg.to_km, units)} along the route, which needs{" "}
          {formatSoc(seg.required_soc)} charge with {formatSoc(seg.available_soc)} available.
        </p>
      ) : null}
      <p className="text-xs">
        This route isn&apos;t a valid plan for your battery. Try another route, a lower reserve
        or a higher charge-to limit below.
      </p>
    </div>
  );
}

function StopItem({ stop, units }: { stop: PlanStop; units: UnitSystem }) {
  const details = [
    stop.station.network ? networkLabel(stop.station.network) : null,
    stop.station.connector, `${stop.station.power_kw} kW`]
    .filter(Boolean)
    .join(" · ");
  return (
    <li className="space-y-0.5 p-3" data-testid="plan-stop">
      <p className="font-medium">
        <span className="mr-2 inline-flex h-6 w-6 items-center justify-center rounded-full bg-primary text-xs text-primary-foreground">
          {stop.sequence}
        </span>
        <Link
          href={`/charging/${stop.station.id}`}
          className="link"
        >
          {stop.station.name}
        </Link>
      </p>
      <p className="text-sm text-muted-foreground">{details}</p>
      <p className="text-sm">
        <span data-testid="plan-stop-soc">{stopSocLabel(stop)}</span> · charge{" "}
        {formatMinutes(stop.charging_minutes)}
      </p>
      <p className="text-xs text-muted-foreground">
        {formatDistanceText(stop.distance_along_route_km, units)} along the route · detour{" "}
        {formatMinutes(stop.detour_minutes)} (estimate)
      </p>
    </li>
  );
}

function Total({ label, value, strong }: { label: string; value: string | null; strong?: boolean }) {
  return (
    <div className="flex justify-between gap-3 py-0.5 text-sm">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className={strong ? "font-semibold" : undefined}>{value ?? "—"}</dd>
    </div>
  );
}

const SAVE_ERRORS: Record<Exclude<SaveTripResult, { ok: true }>["error"], string> = {
  NOT_FOUND: "This plan no longer exists. Plan again to save it.",
  UNAUTHENTICATED: "Your session has ended. Sign in again to save.",
  UNKNOWN: "Couldn't save this trip. Try again.",
};

/**
 * The shared demo account can't save to the database (ADR 0012), so its
 * "Save trip" keeps the plan in this browser instead (`lib/demo-saved-trips`).
 */
function SaveTripInBrowser({ plan }: { plan: PlanResponse }) {
  const [saved, setSaved] = useState<"saved" | "failed" | null>(null);
  if (saved === "saved") {
    return (
      <p role="status" className="flex flex-wrap items-center gap-1.5 text-sm text-primary">
        <BookmarkCheck aria-hidden className="size-4" />
        Saved in this browser.{" "}
        <Link
          href={`/trips/local/${plan.trip_id}`}
          className="font-medium underline-offset-2 hover:underline"
        >
          View trip
        </Link>
      </p>
    );
  }
  return (
    <div className="space-y-1">
      <div className="flex flex-wrap items-center gap-2">
        <Button
          type="button"
          size="sm"
          onClick={() => setSaved(saveBrowserTrip(plan) ? "saved" : "failed")}
        >
          Save trip
        </Button>
        {saved === "failed" ? (
          <p role="alert" className="text-sm text-destructive">
            This browser won&apos;t store the trip. Check that site data isn&apos;t blocked.
          </p>
        ) : null}
      </div>
      <p className="text-xs text-muted-foreground">
        Demo trips are saved only in this browser, not on our servers.
      </p>
    </div>
  );
}

function SaveTrip({ plan }: { plan: PlanResponse }) {
  const demo = useIsDemoAccount();
  if (demo) return <SaveTripInBrowser plan={plan} />;
  return <SaveTripToAccount tripId={plan.trip_id} ready={demo === false} />;
}

function SaveTripToAccount({ tripId, ready }: { tripId: string; ready: boolean }) {
  const [state, setState] = useState<SaveTripResult | null>(null);
  const [pending, startTransition] = useTransition();
  if (state?.ok) {
    return (
      <p role="status" className="flex flex-wrap items-center gap-1.5 text-sm text-primary">
        <BookmarkCheck aria-hidden className="size-4" />
        Saved.{" "}
        <Link href={`/trips/${tripId}`} className="font-medium underline-offset-2 hover:underline">
          View trip
        </Link>
      </p>
    );
  }
  return (
    <div className="flex flex-wrap items-center gap-2">
      <Button
        type="button"
        size="sm"
        disabled={pending || !ready}
        onClick={() => startTransition(async () => setState(await saveTrip(tripId)))}
      >
        {pending ? "Saving…" : "Save trip"}
      </Button>
      {state && !state.ok ? (
        <p role="alert" className="text-sm text-destructive">
          {SAVE_ERRORS[state.error]}
        </p>
      ) : null}
    </div>
  );
}

/**
 * One `POST /routes/plan` result (api §3.7): the stops with arrival →
 * departure charge, charging and detour time and totals, or a prominent
 * "not feasible" with the reason. Every number is the API's; nothing is
 * recomputed here.
 */
export function PlanResult({ plan, units }: { plan: PlanResponse; units: UnitSystem }) {
  const totals = plan.totals;
  return (
    <div className="space-y-3" data-testid="plan-result" data-status={plan.status}>
      {plan.status === "infeasible" || !totals ? (
        <InfeasibleNotice plan={plan} units={units} />
      ) : (
        <>
          <div className="space-y-1 rounded-lg border border-success/30 bg-success/10 p-3">
            <p className="font-semibold text-success">
              {plan.stops.length === 0
                ? "No charging needed"
                : `${plan.stops.length} charging ${plan.stops.length === 1 ? "stop" : "stops"}`}
              {" · "}arrive with {formatSoc(plan.arrival_soc)}
            </p>
            <dl data-testid="plan-totals">
              <Total label="Distance" value={formatDistanceText(plan.route?.distance_km, units)} />
              <Total label="Driving" value={formatMinutes(totals.drive_minutes)} />
              <Total label="Charging" value={formatMinutes(totals.charging_minutes)} />
              <Total label="Detours (estimate)" value={formatMinutes(totals.detour_minutes)} />
              <Total label="Stop overhead" value={formatMinutes(totals.stop_overhead_minutes)} />
              <Total label="Total time" value={formatMinutes(totals.total_minutes)} strong />
            </dl>
          </div>
          {plan.stops.length > 0 ? (
            <ol
              aria-label="Charging stops"
              className="divide-y divide-border rounded-lg border border-border"
            >
              {plan.stops.map((s) => (
                <StopItem key={s.sequence} stop={s} units={units} />
              ))}
            </ol>
          ) : null}
          <OpenInMaps trip={navTripFromPlan(plan.origin, plan.destination, plan.stops)} />
        </>
      )}
      <StartingCharge plan={plan} />
      <PlanAssumptions plan={plan} units={units} />
      <SaveTrip key={plan.trip_id} plan={plan} />
    </div>
  );
}

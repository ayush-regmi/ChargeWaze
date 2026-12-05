"use client";

import { BookmarkCheck } from "lucide-react";
import Link from "next/link";
import { useState, useTransition } from "react";

import { LocalTime } from "@/components/garage/local-time";
import { OpenInMaps } from "@/components/trips/open-in-maps";
import {
  INFEASIBLE_ACTION_LABELS,
  infeasibleCopy,
  type InfeasibleAction,
} from "@/components/trips/infeasible-copy";
import { formatMinutes, formatSoc } from "@/components/trips/plan-payload";
import { splitStationName, stationDetailLine } from "@/components/trips/station-name";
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

/**
 * "Starting battery · 67% · Edit" beside the plan summary (P7-F17), with
 * where the number came from: the car's own reading or one the driver
 * typed. Edit reopens the starting-battery input.
 */
function StartingBattery({ plan, onEdit }: { plan: PlanResponse; onEdit?: () => void }) {
  const manual = plan.starting_soc_source === "override";
  return (
    <div className="space-y-0.5 text-sm" data-testid="plan-starting-soc">
      <p className="flex flex-wrap items-center gap-x-1.5">
        <span className="text-muted-foreground">Starting battery</span>
        <span aria-hidden className="text-muted-foreground">·</span>
        <span className="font-semibold">{formatSoc(plan.starting_soc)}</span>
        {onEdit ? (
          <>
            <span aria-hidden className="text-muted-foreground">·</span>
            <button
              type="button"
              onClick={onEdit}
              className="link text-sm"
              aria-label="Edit starting battery"
            >
              Edit
            </button>
          </>
        ) : null}
      </p>
      <p className="text-xs text-muted-foreground" data-testid="plan-starting-soc-source">
        {manual ? (
          "Entered manually"
        ) : plan.starting_soc_recorded_at ? (
          <>
            Reported by vehicle · <LocalTime iso={plan.starting_soc_recorded_at} />
          </>
        ) : (
          "Reported by vehicle"
        )}
      </p>
    </div>
  );
}

function InfeasibleNotice({
  plan,
  units,
  onAction,
}: {
  plan: PlanResponse;
  units: UnitSystem;
  onAction: Partial<Record<InfeasibleAction, () => void>>;
}) {
  const reason = plan.reason;
  const copy = infeasibleCopy({
    code: reason?.code,
    message: reason?.message,
    reserveSoc: plan.assumptions.reserve_soc,
    chargeToSoc: plan.assumptions.charge_to_soc,
    startingSoc: plan.starting_soc,
    segment: reason?.limiting_segment,
    units,
  });
  const actions = copy.actions.filter((a) => onAction[a]);
  return (
    <div
      role="alert"
      data-testid="plan-infeasible"
      data-code={reason?.code ?? undefined}
      className="space-y-2 rounded-lg border-2 border-destructive/30 bg-destructive/10 p-4 text-sm"
    >
      <p className="text-base font-semibold text-destructive">{copy.headline}</p>
      {copy.detail ? <p className="text-foreground">{copy.detail}</p> : null}
      {copy.stretch ? (
        <p className="text-foreground" data-testid="plan-infeasible-stretch">
          {copy.stretch} <span className="text-muted-foreground">(red on the map)</span>
        </p>
      ) : null}
      {actions.length > 0 ? (
        <div className="flex flex-wrap gap-2 pt-1">
          {actions.map((a, i) => (
            <Button
              key={a}
              type="button"
              size="sm"
              variant={i === 0 ? "default" : "outline"}
              onClick={onAction[a]}
            >
              {INFEASIBLE_ACTION_LABELS[a]}
            </Button>
          ))}
        </div>
      ) : null}
    </div>
  );
}

function StopItem({ stop, units }: { stop: PlanStop; units: UnitSystem }) {
  const name = splitStationName(stop.station.name);
  const details = stationDetailLine(name, {
    network: stop.station.network ? networkLabel(stop.station.network) : null,
    connector: stop.station.connector,
    powerKw: stop.station.power_kw,
  });
  return (
    <li className="flex gap-3 p-3" data-testid="plan-stop">
      <span className="mt-0.5 inline-flex size-6 shrink-0 items-center justify-center rounded-full bg-primary text-xs font-medium text-primary-foreground">
        {stop.sequence}
      </span>
      <div className="min-w-0 space-y-0.5">
        <p className="font-medium">
          {/* The full provider name stays on the link's tooltip and the station page. */}
          <Link
            href={`/charging/${stop.station.id}`}
            className="link"
            title={name && name.raw !== name.title ? name.raw : undefined}
            data-testid="plan-stop-name"
          >
            {name?.title ?? "Unnamed charger"}
          </Link>
        </p>
        {details ? <p className="text-sm text-muted-foreground">{details}</p> : null}
        <p className="text-sm">
          <span data-testid="plan-stop-soc">{stopSocLabel(stop)}</span> · charge{" "}
          {formatMinutes(stop.charging_minutes)}
        </p>
        <p className="text-xs text-muted-foreground">
          {formatDistanceText(stop.distance_along_route_km, units)} along the route · detour{" "}
          {formatMinutes(stop.detour_minutes)} (estimate)
        </p>
      </div>
    </li>
  );
}

function Breakdown({ label, value }: { label: string; value: string | null }) {
  return (
    <div className="flex justify-between gap-3 py-0.5 text-sm">
      <dt className="text-muted-foreground">{label}</dt>
      <dd>{value ?? "—"}</dd>
    </div>
  );
}

const SAVE_ERRORS: Record<Exclude<SaveTripResult, { ok: true }>["error"], string> = {
  NOT_FOUND: "This plan no longer exists. Plan the trip again to save it.",
  UNAUTHENTICATED: "Your session has ended. Sign in again to save.",
  UNKNOWN: "Couldn't save this trip. Try again.",
};

/**
 * The shared demo account can't save to the database (ADR 0012), so its
 * "Save trip" keeps the plan in this browser instead (`lib/demo-saved-trips`).
 */
function SaveTripInBrowser({ plan, primary }: { plan: PlanResponse; primary: boolean }) {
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
          variant={primary ? "default" : "outline"}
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

/**
 * "Save trip" is the view's one solid purple button (ADR 0014), except on an
 * infeasible plan, where fixing the plan is: there it's an outline button.
 */
function SaveTrip({ plan }: { plan: PlanResponse }) {
  const demo = useIsDemoAccount();
  const primary = plan.status !== "infeasible";
  if (demo) return <SaveTripInBrowser plan={plan} primary={primary} />;
  return <SaveTripToAccount tripId={plan.trip_id} ready={demo === false} primary={primary} />;
}

function SaveTripToAccount({
  tripId,
  ready,
  primary,
}: {
  tripId: string;
  ready: boolean;
  primary: boolean;
}) {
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
        variant={primary ? "default" : "outline"}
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

/** "1 recommended stop", "No charging needed". */
export function planHeadline(stops: number): string {
  if (stops === 0) return "No charging needed";
  return `${stops} recommended ${stops === 1 ? "stop" : "stops"}`;
}

/**
 * One `POST /routes/plan` result (api §3.7): the recommended stop count and
 * the starting battery side by side, the total time with the drive / charge /
 * detour breakdown under it, then the stops and "Open directions"; or, for an
 * infeasible plan, what went wrong in driver language and what to do next.
 * Every number is the API's; nothing is recomputed here.
 *
 * `onEditSoc`, `onChooseRoute`, `onAdjust` and `onRaiseLimit` come from the plan panel; an
 * action without a handler isn't offered.
 */
export function PlanResult({
  plan,
  units,
  onEditSoc,
  onChooseRoute,
  onAdjust,
  onRaiseLimit,
}: {
  plan: PlanResponse;
  units: UnitSystem;
  onEditSoc?: () => void;
  onChooseRoute?: () => void;
  onAdjust?: () => void;
  /** Opens the adjust form at its charge-to field. */
  onRaiseLimit?: () => void;
}) {
  const totals = plan.totals;
  const distance = formatDistanceText(plan.route?.distance_km, units);
  return (
    <div className="space-y-3" data-testid="plan-result" data-status={plan.status}>
      {plan.status === "infeasible" || !totals ? (
        <>
          <InfeasibleNotice
            plan={plan}
            units={units}
            onAction={{
              starting_charge: onEditSoc,
              raise_limit: onRaiseLimit,
              another_route: onChooseRoute,
              adjust_plan: onAdjust,
            }}
          />
          <StartingBattery plan={plan} onEdit={onEditSoc} />
        </>
      ) : (
        <>
          <div className="space-y-3 rounded-lg border border-success/30 bg-success/10 p-3">
            <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
              <div className="space-y-0.5">
                <p className="text-lg font-semibold text-success" data-testid="plan-headline">
                  {planHeadline(plan.stops.length)}
                </p>
                <p className="text-sm text-foreground">
                  Arrive with {formatSoc(plan.arrival_soc)}
                  {distance ? ` · ${distance}` : ""}
                </p>
              </div>
              <StartingBattery plan={plan} onEdit={onEditSoc} />
            </div>
            <dl data-testid="plan-totals" className="border-t border-success/20 pt-2">
              <div className="flex items-baseline justify-between gap-3">
                <dt className="text-sm font-medium">Total time</dt>
                <dd className="text-xl font-semibold" data-testid="plan-total-time">
                  {formatMinutes(totals.total_minutes) ?? "—"}
                </dd>
              </div>
              <div className="mt-1 border-l-2 border-success/30 pl-3">
                <Breakdown label="Driving" value={formatMinutes(totals.drive_minutes)} />
                <Breakdown label="Charging" value={formatMinutes(totals.charging_minutes)} />
                <Breakdown label="Detours (estimate)" value={formatMinutes(totals.detour_minutes)} />
                <Breakdown
                  label="Extra time at stops"
                  value={formatMinutes(totals.stop_overhead_minutes)}
                />
              </div>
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
      <PlanAssumptions plan={plan} units={units} />
      <SaveTrip key={plan.trip_id} plan={plan} />
    </div>
  );
}

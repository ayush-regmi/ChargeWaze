"use client";

import Link from "next/link";
import { SlidersHorizontal } from "lucide-react";
import { useRef, useState, useTransition } from "react";

import type { Preferences } from "@/components/profile/preferences";
import { Button } from "@/components/ui/button";
import {
  DEFAULT_PLAN_REQUEST,
  specFieldLabel,
  type PlanErrorCode,
  type PlanOutcome,
  type PlanRequestSettings,
} from "@/lib/plan-format";
import { tryAgainText } from "@/lib/retry-after";
import type { TripPoint } from "@/lib/trip-url";
import type { UnitSystem } from "@/lib/units";

import { planTrip } from "./plan-actions";
import { PlanPreferencesPanel } from "./plan-preferences";
import { PlanResult } from "./plan-result";
import { PlanSocPrompt } from "./plan-soc-prompt";

const ERROR_TEXT: Record<PlanErrorCode, string> = {
  MAPBOX_NOT_CONFIGURED: "Route planning isn't set up on this server yet.",
  MAPBOX_UNREACHABLE: "The map provider isn't responding right now.",
  MAPBOX_ERROR: "The map provider couldn't plan this route.",
  STATIONS_NOT_CONFIGURED: "Charger search isn't set up on this server yet.",
  STATIONS_UNREACHABLE: "The charger directory isn't responding right now.",
  NOT_FOUND: "This vehicle is no longer in your Garage.",
  VALIDATION_ERROR: "These places can't be planned. Pick two different places.",
  UNAUTHENTICATED: "Your session has ended. Sign in again to plan a trip.",
  UNKNOWN: "Couldn't plan this trip.",
};

function Notice({ tone, children }: { tone: "error" | "info"; children: React.ReactNode }) {
  return (
    <div
      role="alert"
      className={
        tone === "error"
          ? "space-y-2 rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive"
          : // Orange border and tint, foreground text: readable in both themes.
            "space-y-2 rounded-lg border border-warning/40 bg-warning/10 p-3 text-sm text-foreground"
      }
    >
      {children}
    </div>
  );
}

/**
 * Charging plan for the selected route (phase4_plan F6): one button that
 * calls `POST /routes/plan`, then the result, the stale-battery prompt, a
 * "vehicle specs incomplete" notice, or an error. The parent keeps each
 * route's outcome and the settings that produced it (so the map can show the
 * stops, and the "Adjust plan" form reuses the same settings) and remounts
 * this panel per route, so one route's plan is never shown for another.
 *
 * P7-F17: "Adjust plan" opens the adjust form; "Starting battery · Edit" and
 * an infeasible plan's "Change starting charge" reopen the starting-battery
 * input; "Choose another route" hands focus back to the route list.
 */
export function PlanPanel({
  vehicleId,
  vehicleTitle,
  origin,
  destination,
  routeIndex,
  routeName,
  preferences,
  units,
  outcome,
  request,
  onOutcome,
  signInHref,
  onChooseRoute,
}: {
  vehicleId: string | null;
  vehicleTitle: string | null;
  origin: TripPoint;
  destination: TripPoint;
  routeIndex: number;
  routeName: string;
  preferences: Preferences | null;
  units: UnitSystem;
  outcome: PlanOutcome | null;
  /** The settings behind `outcome`, or null before the first plan. */
  request: PlanRequestSettings | null;
  onOutcome: (outcome: PlanOutcome, request: PlanRequestSettings) => void;
  signInHref: string;
  /** Moves focus to another route; omitted when there is only one. */
  onChooseRoute?: () => void;
}) {
  const [pending, startTransition] = useTransition();
  const [last, setLast] = useState<PlanRequestSettings>(request ?? DEFAULT_PLAN_REQUEST);
  const [editingSoc, setEditingSoc] = useState(false);
  const [adjustOpen, setAdjustOpen] = useState(false);
  const adjustRef = useRef<HTMLDivElement>(null);

  const canAdjust = Boolean(vehicleId && preferences && outcome && outcome.kind !== "soc_required");
  /** Opens the adjust form; `field` picks the input to focus (default: the first). */
  const openAdjust = (field?: "charge-to") => {
    setAdjustOpen(true);
    // After the <details> opens: bring it into view and focus the field.
    requestAnimationFrame(() => {
      adjustRef.current?.scrollIntoView?.({ block: "nearest", behavior: "smooth" });
      const selector = field ? `input[id$="-${field}"]` : "input";
      adjustRef.current?.querySelector<HTMLInputElement>(selector)?.focus({ preventScroll: true });
    });
  };

  const run = (next: PlanRequestSettings) => {
    if (!vehicleId) return;
    setEditingSoc(false);
    setLast(next);
    startTransition(async () => {
      const result = await planTrip({
        vehicleId,
        origin,
        destination,
        routeIndex,
        preferences: next.preferences,
        startingSocOverride: next.startingSoc,
      });
      onOutcome(result, next);
    });
  };

  return (
    <section aria-labelledby="plan-title" className="space-y-3" data-testid="plan-panel">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="plan-title" className="text-base font-semibold">
          Charging plan for {routeName}
        </h2>
        {!vehicleId ? null : !outcome ? (
          <Button type="button" size="sm" disabled={pending} onClick={() => run(last)}>
            Plan charging stops
          </Button>
        ) : canAdjust ? (
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={pending}
            aria-expanded={adjustOpen}
            onClick={() => (adjustOpen ? setAdjustOpen(false) : openAdjust())}
          >
            <SlidersHorizontal aria-hidden />
            Adjust plan
          </Button>
        ) : null}
      </div>

      {!vehicleId ? (
        <p className="text-sm text-muted-foreground">
          <Link href="/garage" className="font-medium underline-offset-2 hover:underline">
            Connect a vehicle
          </Link>{" "}
          to plan charging stops for its battery.
        </p>
      ) : pending ? (
        <p role="status" className="text-sm text-muted-foreground">
          Planning charging stops on {routeName}…
        </p>
      ) : !outcome ? (
        <p className="text-sm text-muted-foreground">
          Find where to charge your {vehicleTitle ?? "vehicle"} on {routeName}, how long each
          stop takes and the total trip time.
        </p>
      ) : outcome.kind === "plan" && editingSoc ? (
        <PlanSocPrompt
          mode="edit"
          lastSoc={outcome.plan.starting_soc}
          lastRecordedAt={null}
          pending={pending}
          onSubmit={(soc) => run({ ...last, startingSoc: soc })}
          onCancel={() => setEditingSoc(false)}
        />
      ) : outcome.kind === "plan" ? (
        <PlanResult
          plan={outcome.plan}
          units={units}
          onEditSoc={() => setEditingSoc(true)}
          onChooseRoute={onChooseRoute}
          onAdjust={canAdjust ? () => openAdjust() : undefined}
          onRaiseLimit={canAdjust ? () => openAdjust("charge-to") : undefined}
        />
      ) : outcome.kind === "soc_required" ? (
        <PlanSocPrompt
          lastSoc={outcome.lastSoc}
          lastRecordedAt={outcome.lastRecordedAt}
          pending={pending}
          onSubmit={(soc) => run({ ...last, startingSoc: soc })}
        />
      ) : outcome.kind === "specs_incomplete" ? (
        <Notice tone="info">
          <p>
            Your {vehicleTitle ?? "vehicle"} is missing{" "}
            {outcome.missing.length > 0
              ? outcome.missing.map(specFieldLabel).join(", ")
              : "some specs"}
            , so its battery can&apos;t be planned yet.
          </p>
          <Link
            href={`/garage/${vehicleId}`}
            className="font-medium underline-offset-2 hover:underline"
          >
            Add them in the Garage
          </Link>
        </Notice>
      ) : outcome.kind === "route_unavailable" ? (
        <Notice tone="error">
          <p>The map provider no longer offers {routeName}. Search the trip again.</p>
        </Notice>
      ) : outcome.kind === "rate_limited" ? (
        <Notice tone="error">
          <p>
            Too many trip plans in a short time. {tryAgainText(outcome.retryAfterSeconds)}
          </p>
          <Button type="button" size="sm" variant="outline" onClick={() => run(last)}>
            Try again
          </Button>
        </Notice>
      ) : outcome.kind === "preferences_invalid" ? (
        <Notice tone="error">
          <p>
            The reserve must be below the charge-to limit
            {outcome.maxChargeSoc !== null
              ? ` and below ${Math.round(outcome.maxChargeSoc * 100)}%, the most this vehicle charges to`
              : ""}
            . Adjust the preferences below.
          </p>
        </Notice>
      ) : (
        <Notice tone="error">
          <p>{ERROR_TEXT[outcome.code]}</p>
          {outcome.code === "UNAUTHENTICATED" ? (
            <Link href={signInHref} className="font-medium underline-offset-2 hover:underline">
              Sign in
            </Link>
          ) : (
            <Button type="button" size="sm" variant="outline" onClick={() => run(last)}>
              Try again
            </Button>
          )}
        </Notice>
      )}

      {/* Hidden while the battery prompt is open: it has its own charge field. */}
      {canAdjust && preferences && !editingSoc ? (
        <div ref={adjustRef}>
          <PlanPreferencesPanel
            stored={preferences}
            initial={last}
            pending={pending}
            open={adjustOpen}
            onOpenChange={setAdjustOpen}
            onReplan={(r) => {
              setAdjustOpen(false);
              run({ preferences: r.preferences, startingSoc: r.startingSoc ?? last.startingSoc });
            }}
          />
        </div>
      ) : null}
    </section>
  );
}

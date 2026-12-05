import { ArrowUpRight, ChevronRight } from "lucide-react";
import Link from "next/link";

import { FreshnessBadge } from "@/components/garage/freshness-badge";
import { buttonVariants } from "@/components/ui/button";
import { PageHeader } from "@/components/ui/page-header";
import {
  formatDistance,
  formatPercent,
  formatPowerKw,
  type Quantity,
  type UnitSystem,
} from "@/lib/units";
import { cn } from "@/lib/utils";
import { vehicleTitle, type VehicleState, type VehicleSummary } from "@/lib/vehicles";

import { RefreshButton } from "./refresh-button";
import { ExactTime, ShortTime, SignalUpdatedAt } from "./short-time";
import { VehicleIllustration } from "./vehicle-illustration";
import {
  currentChargingDetail,
  isLowBattery,
  isOlderThanUpdate,
  READING_TIME_LABELS,
} from "./vehicle-signals";

type Props = {
  vehicle: Pick<VehicleSummary, "id" | "make" | "model" | "year">;
  state: VehicleState;
  units: UnitSystem;
  /** The shared public demo account (ADR 0012): simulated, read-only data. */
  demo?: boolean;
};

/**
 * The Dashboard for one vehicle, from `GET /api/v1/vehicles/{id}/state`.
 * Every value shows its unit; missing values say so instead of showing a
 * number (PRD §7).
 *
 * Timestamps (P7-F19): one "Last vehicle update" line leads. A card names its
 * own time only when its reading is older than that update; the exact time of
 * every reading sits in the "Reading times" disclosure under the cards.
 *
 * Layout (P7-F5): a hero card with the car, battery and range, then compact
 * cards for odometer, charging status and the charging cable.
 */
export function VehicleStateView({ vehicle, state, units, demo = false }: Props) {
  const { signals, signal_recorded_at: at } = state;
  const awaiting = !state.recorded_at;
  const latest = state.recorded_at ?? undefined;
  const charging = signals.is_charging ?? null;

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <PageHeader
        title={vehicleTitle(vehicle)}
        description={
          state.recorded_at ? (
            <span data-testid="last-vehicle-update">
              Last vehicle update · <ShortTime iso={state.recorded_at} />
            </span>
          ) : undefined
        }
        actions={<QuickLinks vehicleId={vehicle.id} />}
      />

      {awaiting ? (
        <div
          role="status"
          data-testid="awaiting-first-update"
          className="grid gap-x-4 gap-y-3 rounded-lg border border-border bg-muted/50 p-4 text-sm"
        >
          <div className="col-span-full">
            <p className="font-medium">Connected — awaiting first update from your vehicle.</p>
            <p className="mt-1 text-muted-foreground">
              It can take a few minutes after connecting for your car to report its battery
              state. This page will show it once it arrives.
            </p>
          </div>
          {demo ? null : <RefreshButton vehicleId={vehicle.id} />}
        </div>
      ) : state.is_stale && demo ? (
        // The demo car never reports live: its readings are re-seeded daily
        // (.github/workflows/demo-reseed.yml). A neutral note instead of the
        // stale warning, and no Refresh: the demo account can't call
        // Smartcar (ADR 0012).
        <p
          role="status"
          data-testid="demo-data-note"
          className="rounded-lg border border-border bg-muted/50 px-4 py-3 text-sm text-muted-foreground"
        >
          Simulated data, refreshed daily.
        </p>
      ) : state.is_stale ? (
        <div
          data-testid="stale-banner"
          className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-2 rounded-lg border border-warning/30 bg-warning/10 px-4 py-3 text-sm"
        >
          <p role="status" className="text-warning">
            Your car hasn&apos;t reported recently.{" "}
            <span className="text-muted-foreground">Cars report less often while parked.</span>
          </p>
          <RefreshButton vehicleId={vehicle.id} align="end" />
        </div>
      ) : null}

      {awaiting ? null : (
        <>
          <section
            aria-label="Vehicle overview"
            className="grid gap-6 rounded-xl border border-border bg-card p-5 sm:p-6 md:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)] md:items-center"
          >
            <div className="space-y-4">
              <FreshnessBadge
                vehicle={{ last_state_recorded_at: state.recorded_at, is_stale: state.is_stale }}
                demo={demo}
                showTime={false}
              />
              <VehicleIllustration className="mx-auto max-w-md" priority />
            </div>
            <div className="grid grid-cols-2 gap-x-6 gap-y-6 md:grid-cols-1">
              <BatteryStat
                percent={signals.soc_percent ?? null}
                charging={charging === true}
                recordedAt={at.soc_percent}
                latest={latest}
              />
              <Stat
                title="Range"
                subtitle="Manufacturer estimate"
                quantity={formatDistance(signals.range_km, units)}
                recordedAt={at.range_km}
                latest={latest}
              />
            </div>
          </section>

          <div className="grid gap-px overflow-hidden rounded-lg border border-border bg-border sm:grid-cols-3">
            <Card
              title="Odometer"
              recordedAt={signals.odometer_km != null ? at.odometer_km : undefined}
              latest={latest}
            >
              <Value quantity={formatDistance(signals.odometer_km, units)} />
            </Card>
            <ChargingCard
              isCharging={charging}
              detail={signals.charging_status_detail ?? null}
              detailRecordedAt={at.charging_status_detail}
              powerKw={signals.charging_power_kw ?? null}
              recordedAt={at.is_charging}
              powerRecordedAt={at.charging_power_kw}
              latest={latest}
            />
            <CableCard
              connected={signals.cable_connected ?? null}
              recordedAt={at.cable_connected}
              latest={latest}
            />
          </div>

          <ReadingTimes at={at} />
        </>
      )}
    </div>
  );
}

/**
 * "Range updated at 5:31 PM", only when the reading is older than the latest
 * vehicle update; nothing otherwise (P7-F19: times are the exception).
 */
function UpdatedAt({
  label,
  recordedAt,
  latest,
}: {
  label: string;
  recordedAt?: string;
  latest?: string;
}) {
  if (!recordedAt || !latest || !isOlderThanUpdate(recordedAt, latest)) return null;
  return (
    <p className="text-xs text-muted-foreground">
      <SignalUpdatedAt label={label} iso={recordedAt} latest={latest} />
    </p>
  );
}

/**
 * The exact time of each reading, behind a native disclosure (keyboard and
 * screen-reader accessible without extra code). Signals with no reading are
 * left out.
 */
function ReadingTimes({ at }: { at: Record<string, string | undefined> }) {
  const rows = READING_TIME_LABELS.flatMap(([code, label]) => {
    const iso = at[code];
    return iso ? [{ code, label, iso }] : [];
  });
  if (rows.length === 0) return null;
  return (
    <details data-testid="reading-times" className="group text-sm">
      <summary className="inline-flex cursor-pointer items-center gap-1 rounded-sm text-muted-foreground hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring">
        <ChevronRight aria-hidden className="size-4 transition-transform group-open:rotate-90" />
        Reading times
      </summary>
      <dl className="mt-3 grid max-w-md grid-cols-[auto_minmax(0,1fr)] gap-x-6 gap-y-1.5 rounded-lg border border-border px-4 py-3">
        {rows.map(({ code, label, iso }) => (
          <div key={code} className="contents">
            <dt className="text-muted-foreground">{label}</dt>
            <dd className="tabular-nums">
              <ExactTime iso={iso} />
            </dd>
          </div>
        ))}
      </dl>
    </details>
  );
}

function Card({
  title,
  subtitle,
  recordedAt,
  latest,
  tone = "neutral",
  children,
}: {
  title: string;
  subtitle?: string;
  recordedAt?: string;
  latest?: string;
  /** "success" tints the card green: live/good, e.g. charging (ADR 0014). */
  tone?: "neutral" | "success";
  children: React.ReactNode;
}) {
  return (
    <section
      aria-label={title}
      data-tone={tone}
      className={cn(
        "flex flex-col gap-2 p-4 sm:p-5",
        // The cards sit on a bg-border grid (the 1px dividers), so the green
        // tint is layered over an opaque background, not over the border.
        tone === "success"
          ? "bg-background bg-linear-to-b from-success/10 to-success/10"
          : "bg-background",
      )}
    >
      <div className="flex items-baseline justify-between gap-2">
        <h2 className={cn("text-sm", tone === "success" ? "text-success" : "text-muted-foreground")}>
          {title}
        </h2>
        {subtitle ? <p className="text-xs text-muted-foreground">{subtitle}</p> : null}
      </div>
      <div className="flex-1 space-y-1">{children}</div>
      <UpdatedAt label={title} recordedAt={recordedAt} latest={latest} />
    </section>
  );
}

function Value({ quantity, className }: { quantity: Quantity | null; className?: string }) {
  return quantity ? (
    <p className={cn("text-2xl font-semibold tracking-tight tabular-nums", className)}>
      {quantity.value}
      <span className="ml-1 text-sm font-normal text-muted-foreground">{quantity.unit}</span>
    </p>
  ) : (
    <p className="pt-1 text-sm text-muted-foreground">Not reported</p>
  );
}

/** A large hero value (Range); its time only when older than the latest update. */
function Stat({
  title,
  subtitle,
  quantity,
  recordedAt,
  latest,
}: {
  title: string;
  subtitle?: string;
  quantity: Quantity | null;
  recordedAt?: string;
  latest?: string;
}) {
  return (
    <section aria-label={title} className="flex flex-col gap-1.5">
      <div className="flex flex-wrap items-baseline justify-between gap-x-2">
        <h2 className="text-sm text-muted-foreground">{title}</h2>
        {subtitle ? <p className="text-xs text-muted-foreground">{subtitle}</p> : null}
      </div>
      <Value quantity={quantity} className="text-3xl sm:text-4xl" />
      <UpdatedAt label={title} recordedAt={quantity ? recordedAt : undefined} latest={latest} />
    </section>
  );
}

/** Battery: red below 30 % (Notion: Garage), the bar green while charging. */
function BatteryStat({
  percent,
  charging,
  recordedAt,
  latest,
}: {
  percent: number | null;
  charging: boolean;
  recordedAt?: string;
  latest?: string;
}) {
  const quantity = formatPercent(percent);
  const low = isLowBattery(percent);
  return (
    <section aria-label="Battery" data-low={low || undefined} className="flex flex-col gap-1.5">
      <h2 className="text-sm text-muted-foreground">Battery</h2>
      <Value
        quantity={quantity}
        className={cn("text-3xl sm:text-4xl", low && "text-destructive")}
      />
      {quantity && percent != null ? (
        <ChargeMeter percent={percent} tone={low ? "low" : charging ? "charging" : "normal"} />
      ) : null}
      <UpdatedAt label="Battery" recordedAt={quantity ? recordedAt : undefined} latest={latest} />
    </section>
  );
}

function ChargeMeter({
  percent,
  tone,
}: {
  percent: number;
  tone: "low" | "charging" | "normal";
}) {
  const clamped = Math.max(0, Math.min(100, percent));
  return (
    <div aria-hidden className="h-1.5 overflow-hidden rounded-full bg-muted">
      <div
        data-testid="charge-meter"
        className={cn(
          "h-full rounded-full",
          tone === "low" ? "bg-destructive" : tone === "charging" ? "bg-success" : "bg-foreground",
        )}
        style={{ width: `${clamped}%` }}
      />
    </div>
  );
}

function Dot({ live, on = live }: { live: boolean; on?: boolean }) {
  return live ? (
    <span aria-hidden className="relative flex size-2">
      <span className="absolute inline-flex size-full animate-ping rounded-full bg-success opacity-60" />
      <span className="relative inline-flex size-2 rounded-full bg-success" />
    </span>
  ) : (
    <span
      aria-hidden
      className={cn("size-2 rounded-full", on ? "bg-success" : "bg-muted-foreground/40")}
    />
  );
}

/**
 * The car's charging status ("Charging status" is only ever this reading;
 * UI glossary). Status, detail and power are separate signals that update
 * independently, so a power value cached from an earlier session must not
 * look as fresh as the current status: each one names its own time when it's
 * older than the latest update. The detail is also hidden when it's older
 * than the status (currentChargingDetail). A missing power reading only says
 * "not reported": `supported_signals` can't prove a car doesn't offer it.
 */
function ChargingCard({
  isCharging,
  detail,
  detailRecordedAt,
  powerKw,
  recordedAt,
  powerRecordedAt,
  latest,
}: {
  isCharging: boolean | null;
  detail: string | null;
  detailRecordedAt?: string;
  powerKw: number | null;
  recordedAt?: string;
  powerRecordedAt?: string;
  latest?: string;
}) {
  const power = formatPowerKw(powerKw);
  const status = isCharging === null ? null : isCharging ? "Charging" : "Not charging";
  const detailLabel = currentChargingDetail({
    detail,
    detailAt: detailRecordedAt,
    isCharging,
    statusAt: recordedAt,
  });
  return (
    <Card
      title="Charging status"
      tone={isCharging ? "success" : "neutral"}
      recordedAt={isCharging === null ? undefined : recordedAt}
      latest={latest}
    >
      {status === null ? (
        <p className="pt-1 text-sm text-muted-foreground">Not reported</p>
      ) : (
        <p
          className={cn(
            "flex items-center gap-2 pt-1 text-base font-medium",
            isCharging && "text-success",
          )}
        >
          <Dot live={isCharging === true} />
          {status}
        </p>
      )}
      {detailLabel ? (
        <p data-testid="charging-detail" className="text-sm text-muted-foreground">
          {detailLabel}
          <OlderThanUpdate recordedAt={detailRecordedAt} latest={latest} />
        </p>
      ) : null}
      {isCharging ? (
        <p data-testid="charging-power" className="text-sm text-muted-foreground">
          {power ? (
            <>
              {`${power.value} ${power.unit}`}
              <OlderThanUpdate recordedAt={powerRecordedAt} latest={latest} />
            </>
          ) : (
            "Charging power not reported"
          )}
        </p>
      ) : null}
    </Card>
  );
}

/** Charging cable: green while plugged in. */
function CableCard({
  connected,
  recordedAt,
  latest,
}: {
  connected: boolean | null;
  recordedAt?: string;
  latest?: string;
}) {
  return (
    <Card
      title="Cable"
      tone={connected ? "success" : "neutral"}
      recordedAt={connected === null ? undefined : recordedAt}
      latest={latest}
    >
      {connected === null ? (
        <p className="pt-1 text-sm text-muted-foreground">Not reported</p>
      ) : (
        <p
          className={cn(
            "flex items-center gap-2 pt-1 text-base font-medium",
            connected && "text-success",
          )}
        >
          <Dot live={false} on={connected} />
          {connected ? "Plugged in" : "Unplugged"}
        </p>
      )}
    </Card>
  );
}

/** " · updated at 5:31 PM" after an inline value, only when it's older. */
function OlderThanUpdate({ recordedAt, latest }: { recordedAt?: string; latest?: string }) {
  if (!recordedAt || !latest || !isOlderThanUpdate(recordedAt, latest)) return null;
  return (
    <span className="text-xs">
      {" · "}
      <SignalUpdatedAt label="" iso={recordedAt} latest={latest} />
    </span>
  );
}

function QuickLinks({ vehicleId }: { vehicleId: string }) {
  const links = [
    { href: `/garage/${vehicleId}`, label: "View vehicle", primary: false },
    { href: "/charging", label: "Find chargers", primary: false },
    { href: "/trips", label: "Plan a trip", primary: true },
  ];
  return (
    <nav aria-label="Quick links" className="flex flex-wrap gap-2">
      {links.map((link) => (
        <Link
          key={link.href}
          href={link.href}
          className={buttonVariants({ variant: link.primary ? "default" : "outline", size: "sm" })}
        >
          {link.label}
        </Link>
      ))}
    </nav>
  );
}

/** Shown when the user has no connected vehicle. */
export function NoVehicle() {
  return (
    <div
      data-testid="no-vehicle"
      className="mx-auto flex max-w-xl flex-col items-center gap-3 rounded-lg border border-dashed border-border px-6 py-10 text-center"
    >
      <VehicleIllustration className="max-w-60 opacity-70" glow={false} sizes="240px" />
      <h1 className="text-lg font-semibold tracking-tight">No vehicle connected</h1>
      <p className="max-w-sm text-sm text-muted-foreground">
        Connect your EV in the Garage to see its battery level, range and charging status here.
      </p>
      <Link href="/garage" className={cn(buttonVariants({ size: "sm" }), "mt-2")}>
        Go to Garage
        <ArrowUpRight aria-hidden />
      </Link>
    </div>
  );
}


import { formatDistance, formatPercent, type UnitSystem } from "@/lib/units";
import type { VehicleState } from "@/lib/vehicles";

/** Below this battery percentage the value is shown in red (Notion backlog: Garage). */
export const LOW_BATTERY_PERCENT = 30;

export function isLowBattery(percent: number | null | undefined): boolean {
  return percent != null && percent < LOW_BATTERY_PERCENT;
}

/**
 * Whether `supported_signals` (api §3.2) lists a signal. Only a "yes" means
 * anything: the list is a best-effort capability read at connect time (often
 * empty) unioned with every code the car has reported since, so it can be
 * incomplete. A missing code is unknown, never "this car doesn't offer it"
 * (Codex review on #96).
 */
export function listsSignal(supported: readonly string[], code: string): boolean {
  return supported.includes(code);
}

const DETAIL_LABELS: Record<string, string> = {
  CHARGING: "Charging",
  NOT_CHARGING: "Not charging",
  FULLY_CHARGED: "Fully charged",
  CHARGE_COMPLETE: "Charge complete",
  CHARGING_COMPLETE: "Charge complete",
};

/**
 * A readable label for the OEM's detailed charging state (api §3.5). The set
 * of values isn't fixed, so an unknown value is turned into plain words
 * ("WAITING_FOR_SCHEDULE" → "Waiting for schedule") rather than shown raw.
 */
export function chargingDetailLabel(detail: string | null | undefined): string | null {
  const raw = detail?.trim();
  if (!raw) return null;
  const known = DETAIL_LABELS[raw.toUpperCase()];
  if (known) return known;
  const words = raw.replace(/[_-]+/g, " ").replace(/\s+/g, " ").trim().toLowerCase();
  if (!words) return null;
  return words.charAt(0).toUpperCase() + words.slice(1);
}

/**
 * How much older than the charging status a detail reading may be and still
 * describe the same moment. Toyota stamps each signal separately, seconds to
 * minutes apart (P7-R1), so they rarely match exactly.
 */
export const DETAIL_MAX_LAG_MS = 5 * 60 * 1000;

/**
 * The charging detail's label, or null when it adds nothing: no reading, it
 * repeats the status ("Charging" twice), or it's older than the status by
 * more than DETAIL_MAX_LAG_MS, so it may describe an earlier session (an old
 * "Fully charged" under a new "Charging"; Codex review on #96).
 */
export function currentChargingDetail({
  detail,
  detailAt,
  isCharging,
  statusAt,
}: {
  detail: string | null | undefined;
  detailAt: string | null | undefined;
  isCharging: boolean | null | undefined;
  statusAt: string | null | undefined;
}): string | null {
  const label = chargingDetailLabel(detail);
  if (!label || !detailAt) return null;
  const status = isCharging == null ? null : isCharging ? "Charging" : "Not charging";
  if (label === status) return null;
  if (statusAt) {
    const lag = Date.parse(statusAt) - Date.parse(detailAt);
    if (Number.isNaN(lag) || lag > DETAIL_MAX_LAG_MS) return null;
  }
  return label;
}

export type Tone = "success" | "destructive" | "neutral";

export type Reading = {
  /** ChargeWaze signal code. */
  code: string;
  label: string;
  /** The formatted value, or null when the car hasn't reported it yet. */
  value: string | null;
  tone: Tone;
};

/**
 * The latest value of each signal, for the Garage's "Latest readings" chips.
 * A signal shows when it has a value, or when the car lists it as supported
 * but hasn't reported it yet. Anything else is left out (absence is unknown).
 */
export function latestReadings(
  state: Pick<VehicleState, "signals" | "signal_recorded_at"> | null | undefined,
  supported: readonly string[],
  units: UnitSystem,
): Reading[] {
  const s = state?.signals;
  const soc = formatPercent(s?.soc_percent);
  const range = formatDistance(s?.range_km, units);
  const odometer = formatDistance(s?.odometer_km, units);
  const charging = s?.is_charging;
  const cable = s?.cable_connected;
  const at = state?.signal_recorded_at ?? {};
  const detail = currentChargingDetail({
    detail: s?.charging_status_detail,
    detailAt: at.charging_status_detail,
    isCharging: charging,
    statusAt: at.is_charging,
  });

  const all: Reading[] = [
    {
      code: "soc",
      label: "Battery",
      value: soc ? `${soc.value}${soc.unit}` : null,
      tone: isLowBattery(s?.soc_percent) ? "destructive" : "neutral",
    },
    {
      code: "range",
      label: "Range",
      value: range ? `${range.value} ${range.unit}` : null,
      tone: "neutral",
    },
    {
      code: "odometer",
      label: "Odometer",
      value: odometer ? `${odometer.value} ${odometer.unit}` : null,
      tone: "neutral",
    },
    {
      code: "charging_status",
      label: "Charging status",
      value: charging == null ? null : charging ? "Charging" : "Not charging",
      tone: charging ? "success" : "neutral",
    },
    {
      code: "cable_connected",
      label: "Cable",
      value: cable == null ? null : cable ? "Plugged in" : "Unplugged",
      tone: cable ? "success" : "neutral",
    },
    {
      code: "charging_status_detail",
      label: "Charging detail",
      value: detail,
      tone: s?.charging_status_detail?.toUpperCase() === "CHARGING" ? "success" : "neutral",
    },
  ];
  return all.filter((r) => {
    // The detail shows only when currentChargingDetail says it adds something.
    if (r.code === "charging_status_detail") return r.value !== null;
    return r.value !== null || listsSignal(supported, r.code);
  });
}

/**
 * Readings stamped within this much of the latest update count as part of it.
 * The car stamps each signal separately, seconds to minutes apart (P7-R1), so
 * a strict comparison would flag nearly every reading as "older".
 */
export const SAME_UPDATE_MS = DETAIL_MAX_LAG_MS;

/**
 * Whether a signal's reading is older than the vehicle's latest update, so
 * the Dashboard should say when it was taken (P7-F19: timestamps only as
 * exceptions). Missing or unparseable times are never flagged.
 */
export function isOlderThanUpdate(
  readingAt: string | null | undefined,
  latestAt: string | null | undefined,
): boolean {
  if (!readingAt || !latestAt) return false;
  const lag = Date.parse(latestAt) - Date.parse(readingAt);
  return !Number.isNaN(lag) && lag > SAME_UPDATE_MS;
}

/** Labels for the Dashboard's "Reading times" list, in display order. */
export const READING_TIME_LABELS: ReadonlyArray<readonly [code: string, label: string]> = [
  ["soc_percent", "Battery"],
  ["range_km", "Range"],
  ["odometer_km", "Odometer"],
  ["is_charging", "Charging status"],
  ["charging_status_detail", "Charging detail"],
  ["charging_power_kw", "Charging power"],
  ["cable_connected", "Cable"],
];

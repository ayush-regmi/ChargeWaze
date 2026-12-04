import { formatDistance, formatPercent, type UnitSystem } from "@/lib/units";
import type { VehicleState } from "@/lib/vehicles";

/** Below this battery percentage the value is shown in red (Notion backlog: Garage). */
export const LOW_BATTERY_PERCENT = 30;

export function isLowBattery(percent: number | null | undefined): boolean {
  return percent != null && percent < LOW_BATTERY_PERCENT;
}

/**
 * ChargeWaze signal codes (SIGNAL_MAP in
 * services/api/app/integrations/smartcar/schemas.py) that the vehicle state
 * API returns as values.
 */
const KNOWN_SIGNAL_CODES = new Set([
  "soc",
  "range",
  "odometer",
  "charging_status",
  "charging_status_detail",
  "charging_power",
  "charge_limit",
  "cable_connected",
]);

export type Provided = "yes" | "no" | "unknown";

/**
 * Whether the car offers a signal at all, from `supported_signals` (api §3.2).
 * An empty list (right after connecting) or one with no ChargeWaze codes in it
 * says nothing, so it's "unknown", never "no".
 */
export function signalProvided(supported: readonly string[], code: string): Provided {
  if (!supported.some((c) => KNOWN_SIGNAL_CODES.has(c))) return "unknown";
  return supported.includes(code) ? "yes" : "no";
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
 * but hasn't reported it yet. Signals the car doesn't offer are left out.
 */
export function latestReadings(
  state: Pick<VehicleState, "signals"> | null | undefined,
  supported: readonly string[],
  units: UnitSystem,
): Reading[] {
  const s = state?.signals;
  const soc = formatPercent(s?.soc_percent);
  const range = formatDistance(s?.range_km, units);
  const odometer = formatDistance(s?.odometer_km, units);
  const charging = s?.is_charging;
  const cable = s?.cable_connected;
  const detail = chargingDetailLabel(s?.charging_status_detail);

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
      label: "Status",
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
  const status = all.find((r) => r.code === "charging_status")?.value;
  return all.filter((r) => {
    // The detail only adds something when it says more than the status
    // ("Fully charged"), not "Charging" twice.
    if (r.code === "charging_status_detail" && r.value !== null && r.value === status) {
      return false;
    }
    return r.value !== null || signalProvided(supported, r.code) === "yes";
  });
}

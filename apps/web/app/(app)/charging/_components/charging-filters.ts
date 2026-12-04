import {
  EMPTY_FILTERS,
  parseFilters,
  radiusOptions,
  serializeFilters,
  toParams,
  type ChargingFilters,
  type ChargingLevel,
} from "@/lib/stations";
import type { UnitSystem } from "@/lib/units";

/**
 * The Charging page's default filters (phase7_plan.md P7-F4, from the owner's
 * Notion screenshot): DC fast, 150 kW or more, within 10 mi (25 km for metric
 * units), any network. Connectors keep their own default, the vehicle's
 * compatible connectors (F6). All of them combine: a station shows when it
 * matches every filter.
 *
 * A filter missing from the URL means its default. An explicit value always
 * wins, and "All levels" / "Any power" are written as `level=any` /
 * `min_kw=any` so they survive a reload, a shared link and Back from a station
 * page. A plain module, so the server page and the station page can use it.
 */

export const DEFAULT_LEVEL: ChargingLevel = "dc_fast";
export const DEFAULT_MIN_POWER_KW = 150;

/** The default filters, with no place and the radius left to the units. */
export const DEFAULT_CHARGING_FILTERS: ChargingFilters = {
  ...EMPTY_FILTERS,
  level: DEFAULT_LEVEL,
  minPowerKw: DEFAULT_MIN_POWER_KW,
};

/** 10 mi, or 25 km for metric units (no 10 mi option exists in km). */
export function chargingDefaultRadiusKm(units: UnitSystem): number {
  return radiusOptions(units)[1].km;
}

type Params = Parameters<typeof parseFilters>[0];

/**
 * Parse the `/charging` query, filling in the defaults for what's missing.
 * An invalid value is treated as missing. `radiusKm` stays null when missing,
 * since its default depends on the user's units; see `withRadius`.
 */
export function parseChargingFilters(input: Params): ChargingFilters {
  const p = toParams(input);
  const f = parseFilters(p);
  return {
    ...f,
    level: p.get("level") === "any" ? null : (f.level ?? DEFAULT_LEVEL),
    minPowerKw:
      p.get("min_kw") === "any" || f.minPowerKw === 0
        ? null
        : (f.minPowerKw ?? DEFAULT_MIN_POWER_KW),
  };
}

/** The filters with the radius filled in: what the search actually uses. */
export function withRadius(f: ChargingFilters, units: UnitSystem): ChargingFilters {
  return { ...f, radiusKm: f.radiusKm ?? chargingDefaultRadiusKm(units) };
}

/**
 * The same filters with the default radius as null, so two states that mean
 * the same thing compare (and serialize) the same.
 */
export function normalizeRadius(f: ChargingFilters, units: UnitSystem): ChargingFilters {
  return f.radiusKm === chargingDefaultRadiusKm(units) ? { ...f, radiusKm: null } : f;
}

/** The query string (without `?`) for a filter state; defaults are left out. */
export function serializeChargingFilters(f: ChargingFilters): string {
  const p = new URLSearchParams(
    serializeFilters({ ...f, level: null, minPowerKw: null, radiusKm: null }),
  );
  if (f.level === null) p.set("level", "any");
  else if (f.level !== DEFAULT_LEVEL) p.set("level", f.level);
  if (f.minPowerKw === null) p.set("min_kw", "any");
  else if (f.minPowerKw !== DEFAULT_MIN_POWER_KW) p.set("min_kw", String(f.minPowerKw));
  if (f.radiusKm !== null) p.set("radius", String(f.radiusKm));
  return p.toString();
}

/** True when the level or power filter narrows the search below "anything". */
export function hasPowerFilters(f: Pick<ChargingFilters, "level" | "minPowerKw">): boolean {
  return f.level !== null || f.minPowerKw !== null;
}

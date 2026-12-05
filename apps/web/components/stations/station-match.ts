import {
  connectorLabel,
  formatKw,
  type ChargingLevel,
  type ConnectorType,
  type StationConnector,
} from "@/lib/stations";

/**
 * Why a station is in the Chargers list (P7-F18). The stations API matches a
 * whole station: it has one of the connector types, and its *highest* power
 * meets the minimum. So a "150 kW or more" search can list a station whose
 * CCS1 port is 200 kW next to a 50 kW CHAdeMO, or even one where no single
 * connector meets every filter. The card says which connectors do.
 */
export type MatchCriteria = {
  /** Connector types wanted; empty means any type. */
  connectors: readonly ConnectorType[];
  level: ChargingLevel | null;
  minPowerKw: number | null;
};

/** True when the criteria narrow nothing, so "matches" would say nothing. */
export function isOpenCriteria(c: MatchCriteria): boolean {
  return c.connectors.length === 0 && c.level === null && c.minPowerKw === null;
}

/**
 * NACS is both Tesla's Superchargers and its Level 2 wall connectors; above
 * this power it is DC fast. AFDC lists NACS Level 2 at 19.2 kW or less.
 */
const NACS_DC_MIN_KW = 25;

/** A connector's charging level, or null when it can't be told (NACS, power unknown). */
export function connectorLevel(c: Pick<StationConnector, "type" | "power_kw">): ChargingLevel | null {
  if (c.type === "J1772") return "level2";
  if (c.type === "CCS1" || c.type === "CHAdeMO") return "dc_fast";
  if (c.power_kw === null || c.power_kw === undefined) return null;
  return c.power_kw >= NACS_DC_MIN_KW ? "dc_fast" : "level2";
}

/**
 * Whether one connector meets every filter: `yes`, `no`, or `maybe` when it
 * would only if a value the provider didn't report (power, NACS level) were
 * right. Unknown values are never assumed to match (PRD §7).
 */
export function connectorMatch(
  c: Pick<StationConnector, "type" | "power_kw">,
  criteria: MatchCriteria,
): "yes" | "maybe" | "no" {
  if (criteria.connectors.length > 0 && !criteria.connectors.includes(c.type)) return "no";
  let unknown = false;
  if (criteria.level !== null) {
    const level = connectorLevel(c);
    if (level === null) unknown = true;
    else if (level !== criteria.level) return "no";
  }
  if (criteria.minPowerKw !== null) {
    if (c.power_kw === null || c.power_kw === undefined) unknown = true;
    else if (c.power_kw < criteria.minPowerKw) return "no";
  }
  return unknown ? "maybe" : "yes";
}

export type StationMatch = {
  /** `yes`: some connector meets every filter; `maybe`: only with unknown values; `none`. */
  kind: "yes" | "maybe" | "none";
  /** The connectors behind `kind` (empty for `none`). */
  matching: StationConnector[];
  /** Every other connector at the station. */
  other: StationConnector[];
};

export function matchStation(
  connectors: readonly StationConnector[],
  criteria: MatchCriteria,
): StationMatch {
  const yes = connectors.filter((c) => connectorMatch(c, criteria) === "yes");
  if (yes.length > 0) {
    return { kind: "yes", matching: yes, other: connectors.filter((c) => !yes.includes(c)) };
  }
  const maybe = connectors.filter((c) => connectorMatch(c, criteria) === "maybe");
  if (maybe.length > 0) {
    return { kind: "maybe", matching: maybe, other: connectors.filter((c) => !maybe.includes(c)) };
  }
  return { kind: "none", matching: [], other: [...connectors] };
}

/**
 * "2 CCS1 ports, up to 200 kW" for the matching connectors. A missing count
 * drops the number ("CCS1 ports"), missing power reads "power not reported":
 * nothing is filled in.
 */
export function matchSummary(connectors: readonly StationConnector[]): string {
  if (connectors.length === 0) return "";
  const parts = connectors.map((c) =>
    c.count === null || c.count === undefined
      ? connectorLabel(c.type)
      : `${c.count} ${connectorLabel(c.type)}`,
  );
  const counts = connectors.map((c) => c.count);
  const single = counts.length === 1 && counts[0] === 1;
  const known = connectors
    .map((c) => c.power_kw)
    .filter((kw): kw is number => kw !== null && kw !== undefined);
  const power =
    known.length === 0
      ? "power not reported"
      : known.length === connectors.length && single
        ? formatKw(known[0])
        : `up to ${formatKw(Math.max(...known))}`;
  return `${parts.join(" + ")} ${single ? "port" : "ports"}, ${power}`;
}

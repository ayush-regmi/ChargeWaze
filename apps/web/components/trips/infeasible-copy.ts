/**
 * Driver language for an infeasible plan (P7-F17). Each §3.7 `InfeasibleCode`
 * maps to a headline that uses the user's real numbers, the affected stretch
 * from `reason.limiting_segment`, and what to do next. Every number comes
 * from the API; nothing is recomputed.
 */
import { formatDistanceText } from "@/lib/geo-format";
import type { UnitSystem } from "@/lib/units";

import { formatSoc } from "./plan-payload";

/** What the driver can do about it; the planner turns these into buttons. */
export type InfeasibleAction = "starting_charge" | "raise_limit" | "another_route" | "adjust_plan";

export const INFEASIBLE_ACTION_LABELS: Record<InfeasibleAction, string> = {
  starting_charge: "Change starting charge",
  raise_limit: "Raise your charge limit",
  another_route: "Choose another route",
  adjust_plan: "Adjust plan",
};

export type InfeasibleSegment = {
  from_km: number | null;
  to_km: number | null;
  required_soc: number | null;
  available_soc: number | null;
};

export type InfeasibleInput = {
  code: string | null | undefined;
  /** The API's own sentence, shown only for a code this UI doesn't know. */
  message?: string | null;
  reserveSoc: number | null | undefined;
  /**
   * The charge-to limit the plan used (`assumptions.charge_to_soc`). The
   * optimizer never charges a stop above it, so the copy names it rather
   * than implying a full battery.
   */
  chargeToSoc: number | null | undefined;
  startingSoc: number | null | undefined;
  segment: InfeasibleSegment | null | undefined;
  units: UnitSystem;
};

export type InfeasibleCopy = {
  headline: string;
  /** One sentence on why, or null. */
  detail: string | null;
  /** "From 120 mi to 229 mi along the route: …", or null without a segment. */
  stretch: string | null;
  actions: InfeasibleAction[];
};

function minimum(reserve: string | null): string {
  return reserve ? `your ${reserve} minimum` : "your minimum charge";
}

/** True when the charge-to limit is set below a full battery. */
function limitBelowFull(chargeTo: number | null | undefined): chargeTo is number {
  return (
    chargeTo !== null && chargeTo !== undefined && Number.isFinite(chargeTo) && chargeTo < 1 - 1e-9
  );
}

/**
 * How high a stop charges: "to your 80% limit", "fully", or, without a
 * known limit, "as high as your settings allow".
 */
function chargedTo(chargeTo: number | null | undefined): string {
  if (limitBelowFull(chargeTo)) return `to your ${formatSoc(chargeTo)} limit`;
  if (chargeTo !== null && chargeTo !== undefined && Number.isFinite(chargeTo)) return "fully";
  return "as high as your settings allow";
}

function stretchText(input: InfeasibleInput, needWord: string): string | null {
  const seg = input.segment;
  if (!seg) return null;
  const from = formatDistanceText(seg.from_km, input.units);
  const to = formatDistanceText(seg.to_km, input.units);
  if (!from || !to) return null;
  const where = seg.from_km === 0 ? `From the start to ${to}` : `From ${from} to ${to}`;
  const need = formatSoc(seg.required_soc);
  const have = formatSoc(seg.available_soc);
  if (!need || !have) return `${where} along the route.`;
  // `required_soc` is reserve + use, so it can pass 100%: say so plainly.
  const full = (seg.required_soc ?? 0) > 1 ? " (more than a full battery)" : "";
  return `${where} along the route: ${needWord} ${need}${full}, and you'd have ${have}.`;
}

export function infeasibleCopy(input: InfeasibleInput): InfeasibleCopy {
  const reserve = formatSoc(input.reserveSoc);
  const start = formatSoc(input.startingSoc);
  // Below 100%, raising the limit can make the route work: offer that first.
  const raise = limitBelowFull(input.chargeToSoc);
  switch (input.code) {
    case "STARTING_SOC_TOO_LOW":
      return {
        headline: start
          ? `Starting at ${start} leaves you at or below ${minimum(reserve)}.`
          : `Your starting charge is at or below ${minimum(reserve)}.`,
        detail: "Charge before you leave, or enter the charge you'll actually start with.",
        stretch: null,
        actions: ["starting_charge", "adjust_plan"],
      };
    case "RESERVE_SOC_UNREACHABLE":
      return {
        headline: `This route would take you below ${minimum(reserve)}.`,
        detail: `Even charging ${chargedTo(input.chargeToSoc)} at every useful stop, you'd arrive somewhere with less than that.`,
        stretch: stretchText(input, "you'd need"),
        actions: raise
          ? ["starting_charge", "raise_limit", "another_route"]
          : ["starting_charge", "another_route", "adjust_plan"],
      };
    case "NO_COMPATIBLE_CHARGER_IN_RANGE":
      return {
        headline: "No compatible charger is within reach of your starting charge.",
        detail: `You'd drop below ${minimum(reserve)} before the first charger your car can use.`,
        stretch: stretchText(input, "reaching a charger needs"),
        actions: ["starting_charge", "another_route", "adjust_plan"],
      };
    case "DESTINATION_UNREACHABLE":
      return {
        headline: raise
          ? "There's a gap between chargers on this route that your charge limit can't cover."
          : "There's a gap between chargers on this route that your car can't cross.",
        detail: `Even charged ${chargedTo(input.chargeToSoc)} at the last stop before it, you'd drop below ${minimum(reserve)}.`,
        stretch: stretchText(input, "crossing it needs"),
        actions: raise ? ["raise_limit", "another_route"] : ["another_route", "adjust_plan"],
      };
    case "NO_DRIVING_ROUTE":
      return {
        headline: "There's no driving route for this trip.",
        detail: "The map provider couldn't find roads between these places.",
        stretch: null,
        actions: ["another_route"],
      };
    default:
      return {
        headline: "This route doesn't work with your battery.",
        detail: input.message ?? null,
        stretch: stretchText(input, "you'd need"),
        actions: ["starting_charge", "another_route", "adjust_plan"],
      };
  }
}

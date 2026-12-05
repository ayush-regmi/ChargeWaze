import { describe, expect, it } from "vitest";

import { infeasibleCopy } from "@/components/trips/infeasible-copy";
import { normalizeRoad, routeHeadlines, routeRoads } from "@/components/trips/route-names";
import { splitStationName, stationDetailLine } from "@/components/trips/station-name";

describe("route names (P7-F17)", () => {
  it("expands safe abbreviations and drops duplicate roads", () => {
    expect(routeRoads("I 95, I 95 North, NJTP")).toEqual(["I-95", "New Jersey Turnpike"]);
    expect(routeRoads("US 15, QEW")).toEqual(["US-15", "Queen Elizabeth Way"]);
    expect(routeRoads("Garden State Pkwy, I 287 S")).toEqual(["Garden State Parkway", "I-287"]);
    expect(routeRoads(null)).toEqual([]);
    expect(routeRoads(" , ")).toEqual([]);
  });

  it("leaves roads it doesn't know alone", () => {
    expect(normalizeRoad("MD 200")).toBe("MD 200");
    expect(normalizeRoad("Baltimore-Washington Parkway")).toBe("Baltimore-Washington Parkway");
    expect(normalizeRoad("Main Street")).toBe("Main Street");
  });

  it("leads each card with its roads, with 'the' before named roads", () => {
    expect(routeHeadlines(["I 95, I 95 North, NJTP", "I 95, I 295, US 1"])).toEqual([
      "Via I-95 and the New Jersey Turnpike",
      "Via I-95, I-295 and US-1",
    ]);
    expect(routeHeadlines([null])).toEqual([null]);
  });

  it("keeps the distinguishing roads when a route has many", () => {
    expect(
      routeHeadlines(["I 95, I 695, I 895, NJTP, I 278", "I 95, I 695, I 895, US 1"]),
    ).toEqual(["Via I-95, the New Jersey Turnpike and I-278", "Via I-95, US-1 and I-695"]);
  });
});

describe("station names (P7-F17)", () => {
  it("leads with the charger and its site, with the place below", () => {
    const parts = splitStationName("New Castle, DE - New Castle Avenue - Tesla Supercharger");
    expect(parts).toEqual({
      title: "Tesla Supercharger · New Castle Avenue",
      place: "New Castle, DE",
      raw: "New Castle, DE - New Castle Avenue - Tesla Supercharger",
    });
    expect(
      stationDetailLine(parts, { network: "Tesla", connector: "NACS", powerKw: 250 }),
    ).toBe("New Castle, DE · NACS · 250 kW");
  });

  it("handles the shorter Tesla and site-first forms", () => {
    expect(splitStationName("Gettysburg, PA - Tesla Supercharger")).toMatchObject({
      title: "Tesla Supercharger",
      place: "Gettysburg, PA",
    });
    expect(splitStationName("Royal Farms - Tesla Supercharger")).toMatchObject({
      title: "Tesla Supercharger · Royal Farms",
      place: null,
    });
  });

  it("falls back to the provider's name for anything else", () => {
    for (const name of [
      "Walmart 2233 (Frederick, MD)",
      "AMPCAP RR L3 - 2",
      "Royal Farms - Frederick - RFS 332",
      "Clara Barton Service Area",
    ]) {
      expect(splitStationName(name)).toEqual({ title: name, place: null, raw: name });
    }
    expect(splitStationName(null)).toBeNull();
    expect(splitStationName("  ")).toBeNull();
  });

  it("keeps the network when the name doesn't say it", () => {
    const parts = splitStationName("Clara Barton Service Area");
    expect(
      stationDetailLine(parts, { network: "applegreen electric", connector: "NACS", powerKw: 400 }),
    ).toBe("applegreen electric · NACS · 400 kW");
    expect(stationDetailLine(null, { network: null, connector: null, powerKw: null })).toBe("");
  });
});

describe("infeasible copy (P7-F17)", () => {
  const segment = { from_km: 193.1, to_km: 368.1, required_soc: 0.95, available_soc: 0.8 };
  const base = {
    reserveSoc: 0.15,
    chargeToSoc: 0.8,
    startingSoc: 0.67,
    segment,
    units: "imperial" as const,
  };

  it("uses the driver's real reserve for a reserve problem", () => {
    const copy = infeasibleCopy({ ...base, code: "RESERVE_SOC_UNREACHABLE" });
    expect(copy.headline).toBe("This route would take you below your 15% minimum.");
    expect(copy.stretch).toBe(
      "From 120 mi to 229 mi along the route: you'd need 95%, and you'd have 80%.",
    );
    expect(copy.detail).toBe(
      "Even charging to your 80% limit at every useful stop, you'd arrive somewhere with less than that.",
    );
    // The stretch starts at a stop, so the starting charge can't fix it; the limit can.
    expect(copy.actions).toEqual(["raise_limit", "another_route"]);
  });

  it("offers the starting charge when the stretch starts at the start", () => {
    const copy = infeasibleCopy({
      ...base,
      code: "RESERVE_SOC_UNREACHABLE",
      segment: { ...segment, from_km: 0 },
    });
    expect(copy.actions).toEqual(["starting_charge", "another_route", "adjust_plan"]);
  });

  it("never offers a starting charge or limit for a stretch beyond a full battery", () => {
    const over = { from_km: 0, to_km: 244.6, required_soc: 1.05, available_soc: 0.65 };
    const reserve = infeasibleCopy({
      ...base,
      reserveSoc: 0.5,
      chargeToSoc: 0.55,
      code: "RESERVE_SOC_UNREACHABLE",
      segment: over,
    });
    expect(reserve.actions).toEqual(["another_route", "adjust_plan"]);
    expect(reserve.detail).toBe(
      "Even charging to your 55% limit at every useful stop, you'd arrive somewhere with less than that. Your 50% minimum is high for this trip; a lower one in Adjust plan may make this route work.",
    );
    const gap = infeasibleCopy({
      ...base,
      code: "DESTINATION_UNREACHABLE",
      segment: { ...over, from_km: 120 },
    });
    expect(gap.actions).toEqual(["another_route", "adjust_plan"]);
    expect(gap.headline).toBe(
      "There's a gap between chargers on this route that your car can't cross.",
    );
    // 105% - 15% = 90% fits in a battery, so a lower minimum could help.
    expect(gap.detail).toMatch(/Your 15% minimum is high for this trip/);
    // Even a 0% minimum wouldn't fit: no minimum note.
    const hopeless = infeasibleCopy({
      ...base,
      code: "DESTINATION_UNREACHABLE",
      segment: { ...over, from_km: 120, required_soc: 1.3 },
    });
    expect(hopeless.detail).not.toMatch(/minimum is high/);
    expect(hopeless.actions).toEqual(["another_route", "adjust_plan"]);
  });

  it("names the charge-to limit for a gap, and offers to raise it below 100%", () => {
    const below = infeasibleCopy({ ...base, code: "DESTINATION_UNREACHABLE" });
    expect(below.headline).toBe(
      "There's a gap between chargers on this route that your charge limit can't cover.",
    );
    expect(below.detail).toBe(
      "Even charged to your 80% limit at the last stop before it, you'd drop below your 15% minimum.",
    );
    expect(below.detail).not.toMatch(/fully/);
    expect(below.actions).toEqual(["raise_limit", "another_route"]);
  });

  it("says 'fully' and offers no limit change when the limit is 100%", () => {
    const full = { ...base, chargeToSoc: 1 };
    const gap = infeasibleCopy({ ...full, code: "DESTINATION_UNREACHABLE" });
    expect(gap.headline).toBe(
      "There's a gap between chargers on this route that your car can't cross.",
    );
    expect(gap.detail).toBe(
      "Even charged fully at the last stop before it, you'd drop below your 15% minimum.",
    );
    expect(gap.actions).toEqual(["another_route", "adjust_plan"]);
    const reserve = infeasibleCopy({ ...full, code: "RESERVE_SOC_UNREACHABLE" });
    expect(reserve.detail).toMatch(/^Even charging fully at every useful stop/);
    expect(reserve.actions).not.toContain("raise_limit");
  });

  it("doesn't claim a limit it doesn't know", () => {
    const copy = infeasibleCopy({ ...base, chargeToSoc: null, code: "DESTINATION_UNREACHABLE" });
    expect(copy.detail).toBe(
      "Even charged as high as your settings allow at the last stop before it, you'd drop below your 15% minimum.",
    );
    expect(copy.actions).not.toContain("raise_limit");
  });

  it("maps every infeasible code to plain copy and an action", () => {
    const codes = [
      "STARTING_SOC_TOO_LOW",
      "RESERVE_SOC_UNREACHABLE",
      "NO_COMPATIBLE_CHARGER_IN_RANGE",
      "DESTINATION_UNREACHABLE",
      "NO_DRIVING_ROUTE",
    ];
    for (const code of codes) {
      const copy = infeasibleCopy({ ...base, code });
      expect(copy.headline).not.toMatch(/feasible|reserve can't|unreachable/i);
      expect(copy.actions.length).toBeGreaterThan(0);
    }
    expect(infeasibleCopy({ ...base, code: "STARTING_SOC_TOO_LOW" }).headline).toBe(
      "Starting at 67% leaves you at or below your 15% minimum.",
    );
    expect(infeasibleCopy({ ...base, code: "STARTING_SOC_TOO_LOW" }).actions[0]).toBe(
      "starting_charge",
    );
    expect(infeasibleCopy({ ...base, code: "NO_DRIVING_ROUTE" }).actions).toEqual([
      "another_route",
    ]);
  });

  it("says when a stretch needs more than a full battery", () => {
    const copy = infeasibleCopy({
      ...base,
      code: "RESERVE_SOC_UNREACHABLE",
      segment: { from_km: 0, to_km: 244.6, required_soc: 1.05, available_soc: 0.65 },
    });
    expect(copy.stretch).toBe(
      "From the start to 152 mi along the route: you'd need 105% (more than a full battery), and you'd have 65%.",
    );
  });

  it("says 'from the start' for the first stretch", () => {
    const copy = infeasibleCopy({
      ...base,
      code: "NO_COMPATIBLE_CHARGER_IN_RANGE",
      segment: { ...segment, from_km: 0 },
    });
    expect(copy.stretch).toMatch(/^From the start to 229 mi along the route: reaching a charger needs 95%/);
  });

  it("shows the API's sentence only for a code it doesn't know, and copes with missing numbers", () => {
    const copy = infeasibleCopy({
      code: "SOMETHING_NEW",
      message: "Solver said no.",
      reserveSoc: null,
      chargeToSoc: null,
      startingSoc: null,
      segment: null,
      units: "metric",
    });
    expect(copy.headline).toBe("This route doesn't work with your battery.");
    expect(copy.detail).toBe("Solver said no.");
    expect(copy.stretch).toBeNull();
    expect(
      infeasibleCopy({
        code: "RESERVE_SOC_UNREACHABLE",
        reserveSoc: null,
        chargeToSoc: null,
        startingSoc: null,
        segment: null,
        units: "metric",
      })
        .headline,
    ).toBe("This route would take you below your minimum charge.");
  });
});

import { describe, expect, it } from "vitest";

import {
  connectorLevel,
  connectorMatch,
  isOpenCriteria,
  matchStation,
  matchSummary,
  type MatchCriteria,
} from "@/components/stations/station-match";

const fast150: MatchCriteria = { connectors: ["CCS1"], level: "dc_fast", minPowerKw: 150 };

describe("station match (P7-F18)", () => {
  it("tells levels from the connector type, and NACS from its power", () => {
    expect(connectorLevel({ type: "J1772", power_kw: 7 })).toBe("level2");
    expect(connectorLevel({ type: "CCS1", power_kw: null })).toBe("dc_fast");
    expect(connectorLevel({ type: "CHAdeMO", power_kw: 50 })).toBe("dc_fast");
    expect(connectorLevel({ type: "NACS", power_kw: 250 })).toBe("dc_fast");
    expect(connectorLevel({ type: "NACS", power_kw: 11.5 })).toBe("level2");
    expect(connectorLevel({ type: "NACS", power_kw: null })).toBeNull();
  });

  it("matches a connector only on every filter, and never assumes an unknown value", () => {
    expect(connectorMatch({ type: "CCS1", power_kw: 200 }, fast150)).toBe("yes");
    expect(connectorMatch({ type: "CHAdeMO", power_kw: 200 }, fast150)).toBe("no");
    expect(connectorMatch({ type: "CCS1", power_kw: 50 }, fast150)).toBe("no");
    expect(connectorMatch({ type: "CCS1", power_kw: null }, fast150)).toBe("maybe");
    const anyType = { ...fast150, connectors: [] };
    expect(connectorMatch({ type: "J1772", power_kw: 19 }, anyType)).toBe("no");
    expect(connectorMatch({ type: "NACS", power_kw: null }, anyType)).toBe("maybe");
  });

  it("splits a station into the connectors that match and the others", () => {
    const m = matchStation(
      [
        { type: "CCS1", count: 2, power_kw: 200 },
        { type: "CHAdeMO", count: 1, power_kw: 50 },
      ],
      fast150,
    );
    expect(m.kind).toBe("yes");
    expect(m.matching.map((c) => c.type)).toEqual(["CCS1"]);
    expect(m.other.map((c) => c.type)).toEqual(["CHAdeMO"]);
    expect(matchSummary(m.matching)).toBe("2 CCS1 ports, up to 200 kW");
  });

  it("says when no single connector meets every filter", () => {
    // Listed by the API (it has CCS1, and its highest power is 250 kW), but
    // the CCS1 port is only 50 kW.
    const m = matchStation(
      [
        { type: "CCS1", count: 1, power_kw: 50 },
        { type: "NACS", count: 8, power_kw: 250 },
      ],
      fast150,
    );
    expect(m).toEqual({ kind: "none", matching: [], other: expect.any(Array) });
    expect(m.other).toHaveLength(2);
  });

  it("falls back to 'maybe' when only unknown power could match", () => {
    const m = matchStation([{ type: "CCS1", count: null, power_kw: null }], fast150);
    expect(m.kind).toBe("maybe");
    expect(matchSummary(m.matching)).toBe("CCS1 ports, power not reported");
  });

  it("summarises one port and several types", () => {
    expect(matchSummary([{ type: "CCS1", count: 1, power_kw: 62 }])).toBe("1 CCS1 port, 62 kW");
    expect(
      matchSummary([
        { type: "CCS1", count: 2, power_kw: 150 },
        { type: "NACS", count: 4, power_kw: 250 },
      ]),
    ).toBe("2 CCS1 + 4 NACS (Tesla) ports, up to 250 kW");
  });

  it("treats no filters at all as nothing to match", () => {
    expect(isOpenCriteria({ connectors: [], level: null, minPowerKw: null })).toBe(true);
    expect(isOpenCriteria(fast150)).toBe(false);
  });
});

import { describe, expect, it } from "vitest";

import { isActive, isItemActive, NAV_ITEMS, TRIPS_LINKS } from "@/lib/nav";
import { historyHref } from "@/app/(app)/trips/_lists/paging";

const [plan, saved, history] = TRIPS_LINKS;
const trips = NAV_ITEMS.find((i) => i.label === "Trips")!;

describe("nav model", () => {
  it("isActive matches the route and its sub-routes, not look-alike prefixes", () => {
    expect(isActive("/garage", "/garage")).toBe(true);
    expect(isActive("/garage/abc", "/garage")).toBe(true);
    expect(isActive("/garages", "/garage")).toBe(false);
    expect(isActive(null, "/garage")).toBe(false);
  });

  it("splits /trips/* between Plan a trip, Saved plans and Drive history", () => {
    const owner = (p: string) => TRIPS_LINKS.filter((l) => isItemActive(p, l)).map((l) => l.label);
    expect(owner("/trips")).toEqual([plan.label]);
    expect(owner("/trips/saved")).toEqual([saved.label]);
    expect(owner("/trips/some-id")).toEqual([saved.label]);
    expect(owner("/trips/local/some-id")).toEqual([saved.label]);
    expect(owner("/trips/history")).toEqual([history.label]);
    expect(owner("/tripsy")).toEqual([]);
  });

  it("Trips as a whole covers every /trips page", () => {
    for (const p of ["/trips", "/trips/saved", "/trips/history", "/trips/x"]) {
      expect(isItemActive(p, trips)).toBe(true);
    }
    expect(isItemActive("/dashboard", trips)).toBe(false);
    expect(isItemActive(null, trips)).toBe(false);
  });
});

describe("historyHref", () => {
  it("builds Drive history URLs", () => {
    expect(historyHref("all")).toBe("/trips/history");
    expect(historyHref("needs_review")).toBe("/trips/history?review=needs_review");
    expect(historyHref("all", "abc")).toBe("/trips/history?cursor=abc");
  });
});

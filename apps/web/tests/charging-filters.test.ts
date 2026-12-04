import { describe, expect, it } from "vitest";

import {
  DEFAULT_CHARGING_FILTERS,
  chargingDefaultRadiusKm,
  hasPowerFilters,
  normalizeRadius,
  parseChargingFilters,
  serializeChargingFilters,
  withRadius,
} from "@/app/(app)/charging/_components/charging-filters";
import { EMPTY_FILTERS, toStationsQuery } from "@/lib/stations";

const at = { lat: 39.4143, lon: -77.4105, label: "Frederick" };

describe("Charging default filters (P7-F4)", () => {
  it("defaults to DC fast and 150 kW or more when the URL says nothing", () => {
    expect(parseChargingFilters({})).toEqual({
      ...EMPTY_FILTERS,
      level: "dc_fast",
      minPowerKw: 150,
    });
    expect(DEFAULT_CHARGING_FILTERS).toEqual(parseChargingFilters({}));
  });

  it("defaults the radius to 10 mi, or 25 km for metric units", () => {
    expect(chargingDefaultRadiusKm("imperial")).toBeCloseTo(16.09, 2);
    expect(chargingDefaultRadiusKm("metric")).toBe(25);
    expect(withRadius(DEFAULT_CHARGING_FILTERS, "imperial").radiusKm).toBeCloseTo(16.09, 2);
    expect(withRadius({ ...DEFAULT_CHARGING_FILTERS, radiusKm: 50 }, "metric").radiusKm).toBe(50);
  });

  it("lets an explicit URL value beat each default", () => {
    expect(
      parseChargingFilters({ level: "level2", min_kw: "50", radius: "40.23", network: "Tesla" }),
    ).toMatchObject({ level: "level2", minPowerKw: 50, radiusKm: 40.23, networks: ["Tesla"] });
  });

  it("reads `any` (and 0 kW) as no level or power filter", () => {
    expect(parseChargingFilters({ level: "any", min_kw: "any" })).toMatchObject({
      level: null,
      minPowerKw: null,
    });
    expect(parseChargingFilters({ min_kw: "0" }).minPowerKw).toBeNull();
  });

  it("treats an invalid value as missing", () => {
    expect(parseChargingFilters({ level: "turbo", min_kw: "-3" })).toMatchObject({
      level: "dc_fast",
      minPowerKw: 150,
    });
  });

  it("keeps the vehicle's connectors as the connector default", () => {
    expect(parseChargingFilters({}).connectors).toBeNull();
    expect(
      toStationsQuery(withRadius({ ...DEFAULT_CHARGING_FILTERS, location: at }, "imperial"), {
        vehicleId: "v1",
        vehicleConnectors: ["NACS", "CCS1"],
        units: "imperial",
      }),
    ).toMatchObject({
      connector: ["NACS", "CCS1"],
      charging_level: "dc_fast",
      min_power_kw: 150,
      radius_km: chargingDefaultRadiusKm("imperial"),
    });
  });

  it("leaves the defaults out of the URL and writes `any` for an opened filter", () => {
    expect(serializeChargingFilters(DEFAULT_CHARGING_FILTERS)).toBe("");
    expect(serializeChargingFilters(EMPTY_FILTERS)).toBe("level=any&min_kw=any");
    expect(
      serializeChargingFilters({
        ...DEFAULT_CHARGING_FILTERS,
        location: at,
        level: "level2",
        minPowerKw: 50,
        radiusKm: 40.23,
      }),
    ).toBe("lat=39.4143&lon=-77.4105&place=Frederick&level=level2&min_kw=50&radius=40.23");
  });

  it("round-trips through the URL", () => {
    for (const f of [
      DEFAULT_CHARGING_FILTERS,
      EMPTY_FILTERS,
      { ...DEFAULT_CHARGING_FILTERS, location: at, connectors: "any" as const, level: "level2" as const },
      { ...EMPTY_FILTERS, minPowerKw: 250, radiusKm: 80, networks: ["Tesla"] },
    ]) {
      expect(parseChargingFilters(new URLSearchParams(serializeChargingFilters(f)))).toEqual(f);
    }
  });

  it("stores the default radius as null so equal states compare equal", () => {
    const tenMiles = { ...DEFAULT_CHARGING_FILTERS, radiusKm: chargingDefaultRadiusKm("imperial") };
    expect(normalizeRadius(tenMiles, "imperial").radiusKm).toBeNull();
    expect(normalizeRadius({ ...DEFAULT_CHARGING_FILTERS, radiusKm: 40.23 }, "imperial").radiusKm).toBe(
      40.23,
    );
    expect(normalizeRadius(tenMiles, "metric").radiusKm).toBe(tenMiles.radiusKm);
  });

  it("knows when level or power narrows the search", () => {
    expect(hasPowerFilters(DEFAULT_CHARGING_FILTERS)).toBe(true);
    expect(hasPowerFilters({ level: null, minPowerKw: 50 })).toBe(true);
    expect(hasPowerFilters(EMPTY_FILTERS)).toBe(false);
  });
});

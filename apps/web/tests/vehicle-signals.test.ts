import { describe, expect, it } from "vitest";

import {
  chargingDetailLabel,
  isLowBattery,
  latestReadings,
  signalProvided,
} from "@/components/dashboard/vehicle-signals";

describe("chargingDetailLabel", () => {
  it("maps known values and turns unknown ones into words, never raw codes", () => {
    expect(chargingDetailLabel("NOT_CHARGING")).toBe("Not charging");
    expect(chargingDetailLabel("FULLY_CHARGED")).toBe("Fully charged");
    expect(chargingDetailLabel("WAITING_FOR_SCHEDULE")).toBe("Waiting for schedule");
    expect(chargingDetailLabel("charging-paused")).toBe("Charging paused");
  });

  it("returns null for nothing", () => {
    expect(chargingDetailLabel(null)).toBeNull();
    expect(chargingDetailLabel("  ")).toBeNull();
    expect(chargingDetailLabel("__")).toBeNull();
  });
});

describe("signalProvided", () => {
  it("is unknown for an empty list or one with no ChargeWaze codes", () => {
    expect(signalProvided([], "charging_power")).toBe("unknown");
    expect(signalProvided(["charge-ischarging"], "charging_power")).toBe("unknown");
  });

  it("says yes or no once the car lists its signals", () => {
    expect(signalProvided(["soc", "charging_power"], "charging_power")).toBe("yes");
    expect(signalProvided(["soc", "range"], "charging_power")).toBe("no");
  });
});

describe("isLowBattery", () => {
  it("is true below 30%", () => {
    expect(isLowBattery(29.9)).toBe(true);
    expect(isLowBattery(30)).toBe(false);
    expect(isLowBattery(null)).toBe(false);
  });
});

describe("latestReadings", () => {
  it("formats values in the user's units and skips signals the car doesn't offer", () => {
    const readings = latestReadings(
      {
        signals: {
          soc_percent: 50,
          range_km: 160.934,
          odometer_km: null,
          is_charging: false,
          charging_power_kw: null,
          cable_connected: false,
          charging_status_detail: null,
        },
      },
      ["soc", "range", "charging_status", "cable_connected"],
      "imperial",
    );
    expect(readings.map((r) => [r.label, r.value])).toEqual([
      ["Battery", "50%"],
      ["Range", "100 mi"],
      ["Status", "Not charging"],
      ["Cable", "Unplugged"],
    ]);
  });
});

describe("latestReadings detail", () => {
  const signals = {
    soc_percent: null,
    range_km: null,
    odometer_km: null,
    is_charging: false,
    charging_power_kw: null,
    cable_connected: true,
    charging_status_detail: "FULLY_CHARGED",
  };

  it("shows the charging detail when it says more than the status", () => {
    const readings = latestReadings({ signals }, [], "metric");
    expect(readings.map((r) => r.value)).toEqual(["Not charging", "Plugged in", "Fully charged"]);
  });

  it("drops the detail when it repeats the status", () => {
    const readings = latestReadings(
      { signals: { ...signals, charging_status_detail: "NOT_CHARGING" } },
      [],
      "metric",
    );
    expect(readings.map((r) => r.label)).toEqual(["Status", "Cable"]);
  });
});

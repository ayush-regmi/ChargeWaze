import { describe, expect, it } from "vitest";

import {
  chargingDetailLabel,
  isLowBattery,
  isOlderThanUpdate,
  currentChargingDetail,
  latestReadings,
  listsSignal,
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

describe("listsSignal", () => {
  it("only says yes; absence from the list proves nothing", () => {
    expect(listsSignal(["soc", "charging_power"], "charging_power")).toBe(true);
    expect(listsSignal(["soc"], "charging_power")).toBe(false);
    expect(listsSignal([], "soc")).toBe(false);
  });
});

describe("currentChargingDetail", () => {
  const base = {
    detail: "FULLY_CHARGED",
    detailAt: "2026-11-06T18:50:00Z",
    isCharging: false,
    statusAt: "2026-11-06T18:52:00Z",
  };

  it("keeps a detail read within a few minutes of the status", () => {
    expect(currentChargingDetail(base)).toBe("Fully charged");
    // Newer than the status is fine too.
    expect(currentChargingDetail({ ...base, detailAt: "2026-11-06T18:55:00Z" })).toBe(
      "Fully charged",
    );
  });

  it("drops a detail more than five minutes older than the status", () => {
    expect(currentChargingDetail({ ...base, detailAt: "2026-11-06T18:46:59Z" })).toBeNull();
  });

  it("drops a detail that repeats the status or has no timestamp", () => {
    expect(currentChargingDetail({ ...base, detail: "NOT_CHARGING" })).toBeNull();
    expect(currentChargingDetail({ ...base, detailAt: undefined })).toBeNull();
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
        signal_recorded_at: {},
      },
      ["soc", "range", "charging_status", "cable_connected"],
      "imperial",
    );
    expect(readings.map((r) => [r.label, r.value])).toEqual([
      ["Battery", "50%"],
      ["Range", "100 mi"],
      ["Charging status", "Not charging"],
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

  const signal_recorded_at = {
    is_charging: "2026-11-06T18:52:00Z",
    charging_status_detail: "2026-11-06T18:51:00Z",
  };

  it("shows the charging detail when it says more than the status", () => {
    const readings = latestReadings({ signals, signal_recorded_at }, [], "metric");
    expect(readings.map((r) => r.value)).toEqual(["Not charging", "Plugged in", "Fully charged"]);
  });

  it("drops the detail when it repeats the status", () => {
    const readings = latestReadings(
      { signals: { ...signals, charging_status_detail: "NOT_CHARGING" }, signal_recorded_at },
      [],
      "metric",
    );
    expect(readings.map((r) => r.label)).toEqual(["Charging status", "Cable"]);
  });
});

describe("isOlderThanUpdate", () => {
  const latest = "2026-12-03T18:00:00Z";

  it("treats readings within five minutes as part of the latest update", () => {
    expect(isOlderThanUpdate("2026-12-03T18:00:00Z", latest)).toBe(false);
    expect(isOlderThanUpdate("2026-12-03T17:55:00Z", latest)).toBe(false);
  });

  it("flags older readings", () => {
    expect(isOlderThanUpdate("2026-12-03T17:54:59Z", latest)).toBe(true);
    expect(isOlderThanUpdate("2026-12-02T09:00:00Z", latest)).toBe(true);
  });

  it("never flags a missing or unreadable time", () => {
    expect(isOlderThanUpdate(undefined, latest)).toBe(false);
    expect(isOlderThanUpdate("2026-12-02T09:00:00Z", null)).toBe(false);
    expect(isOlderThanUpdate("nope", latest)).toBe(false);
  });
});

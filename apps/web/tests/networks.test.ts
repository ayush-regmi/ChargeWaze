import { describe, expect, it } from "vitest";

import { STATION_NETWORKS, networkFilterOptions, networkLabel } from "@/lib/networks";

describe("networks", () => {
  it("has one entry per AFDC value", () => {
    const values = STATION_NETWORKS.map((n) => n.value);
    expect(new Set(values).size).toBe(values.length);
  });

  it("labels known values and passes unknown ones through", () => {
    expect(networkLabel("Tesla")).toBe("Tesla Supercharger");
    expect(networkLabel("ChargePoint Network")).toBe("ChargePoint");
    expect(networkLabel("Tesla,Electrify Canada")).toBe("Tesla,Electrify Canada");
  });

  it("merges extras without duplicates and sorts by label", () => {
    const options = networkFilterOptions(["Tesla", "Zzz Local", ""]);
    expect(options.filter((o) => o.value === "Tesla")).toHaveLength(1);
    expect(options).toContainEqual({ value: "Zzz Local", label: "Zzz Local" });
    expect(options).toHaveLength(STATION_NETWORKS.length + 1);
    const labels = options.map((o) => o.label);
    expect(labels).toEqual(
      [...labels].sort((a, b) => a.localeCompare(b, undefined, { sensitivity: "base" })),
    );
  });
});

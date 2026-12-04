import { render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { formatUtc } from "@/components/garage/local-time";
import { SpecsPanel } from "@/components/garage/specs-panel";
import { EmptyGarage, VehicleCard } from "@/components/garage/vehicle-card";
import type { VehicleState, VehicleSummary } from "@/lib/vehicles";

// The server action module pulls in Supabase/Next server code; the card only
// needs a callable.
vi.mock("@/app/(app)/garage/actions", () => ({
  disconnectVehicle: vi.fn(),
  setPrimaryVehicle: vi.fn(),
}));

const base: VehicleSummary = {
  id: "0b6c1f7e-2d3a-4c5b-8e9f-0a1b2c3d4e5f",
  make: "Toyota",
  model: "bZ XLE",
  year: 2026,
  connection_status: "connected",
  supported_signals: ["soc", "range", "odometer", "charging_status"],
  last_state_recorded_at: "2026-11-06T18:52:00Z",
  is_stale: false,
};

const state: VehicleState = {
  vehicle_id: base.id,
  recorded_at: "2026-11-06T18:52:00Z",
  received_at: "2026-11-06T18:52:08Z",
  source: "smartcar",
  is_stale: false,
  signals: {
    soc_percent: 82,
    range_km: 300,
    odometer_km: null,
    is_charging: true,
    charging_power_kw: null,
    cable_connected: true,
    charging_status_detail: "CHARGING",
  },
  signal_recorded_at: {},
};

function chips() {
  return within(screen.getByRole("list", { name: "Latest readings" })).getAllByRole("listitem");
}

describe("VehicleCard", () => {
  it("renders title, link, latest readings and the up-to-date marker", () => {
    render(<VehicleCard vehicle={base} state={state} units="metric" />);
    const card = screen.getByRole("article", { name: "2026 Toyota bZ XLE" });
    expect(within(card).getByRole("link", { name: "2026 Toyota bZ XLE" })).toHaveAttribute(
      "href",
      `/garage/${base.id}`,
    );
    // Values, not bare capability names. Odometer is supported but unreported;
    // the cable has a value though the list doesn't name it; the detail
    // ("Charging") repeats the status, so it's left out.
    expect(chips().map((li) => li.textContent)).toEqual([
      "Battery82%",
      "Range300 km",
      "OdometerNo reading yet",
      "Charging statusCharging",
      "CablePlugged in",
    ]);
    expect(within(card).getByText("Up to date")).toBeInTheDocument();
    expect(within(card).getByTestId("vehicle-illustration")).toBeInTheDocument();
    expect(card.querySelector("time")).toHaveAttribute("datetime", base.last_state_recorded_at);
    expect(within(card).getByRole("button", { name: "Disconnect" })).toBeInTheDocument();
  });

  it("colors charging and a plugged-in cable green and a low battery red", () => {
    render(
      <VehicleCard
        vehicle={base}
        state={{ ...state, signals: { ...state.signals, soc_percent: 12 } }}
        units="metric"
      />,
    );
    const tone = (code: string) =>
      chips().find((li) => li.dataset.signal === code)?.dataset.tone;
    expect(tone("soc")).toBe("destructive");
    expect(tone("charging_status")).toBe("success");
    expect(tone("cable_connected")).toBe("success");
    expect(tone("range")).toBe("neutral");
  });

  it("shows only supported signals without a state", () => {
    render(<VehicleCard vehicle={base} state={null} />);
    expect(chips().map((li) => li.textContent)).toEqual([
      "BatteryNo reading yet",
      "RangeNo reading yet",
      "OdometerNo reading yet",
      "Charging statusNo reading yet",
    ]);
  });

  it("shows the stale marker", () => {
    render(<VehicleCard vehicle={{ ...base, is_stale: true }} />);
    expect(screen.getByText("Not recent")).toHaveAttribute("data-freshness", "stale");
  });

  it("shows the demo account a neutral marker instead of the stale one", () => {
    render(<VehicleCard vehicle={{ ...base, is_stale: true }} demo />);
    expect(screen.getByText("Simulated data")).toHaveAttribute("data-freshness", "simulated");
  });

  it("styles Disconnect red and Set as primary purple", () => {
    render(<VehicleCard vehicle={base} />);
    expect(screen.getByRole("button", { name: "Disconnect" })).toHaveAttribute(
      "data-variant",
      "destructive",
    );
    expect(screen.getByRole("button", { name: "Set as primary" })).toHaveClass("text-primary");
  });

  it("shows 'Awaiting first update' with no telemetry and no signals", () => {
    render(
      <VehicleCard
        vehicle={{ ...base, last_state_recorded_at: null, is_stale: true, supported_signals: [] }}
      />,
    );
    expect(screen.getByText("Awaiting first update")).toBeInTheDocument();
    expect(screen.queryByText(/last update/i)).not.toBeInTheDocument();
    expect(screen.getByText(/readings will appear/i)).toBeInTheDocument();
  });

  it("has no disconnect button for a disconnected vehicle", () => {
    render(<VehicleCard vehicle={{ ...base, connection_status: "disconnected" }} />);
    expect(screen.queryByRole("button", { name: "Disconnect" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Set as primary" })).not.toBeInTheDocument();
  });

  it("offers 'Set as primary' on a connected non-primary vehicle", () => {
    render(<VehicleCard vehicle={base} />);
    expect(screen.getByRole("button", { name: "Set as primary" })).toBeInTheDocument();
    expect(screen.queryByText("Primary")).not.toBeInTheDocument();
  });

  it("shows the Primary badge instead of the button on the primary vehicle", () => {
    render(<VehicleCard vehicle={base} isPrimary />);
    expect(screen.getByText("Primary")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Set as primary" })).not.toBeInTheDocument();
  });
});

describe("EmptyGarage", () => {
  it("prompts to add a vehicle", () => {
    render(<EmptyGarage />);
    expect(screen.getByText("No vehicles yet")).toBeInTheDocument();
    expect(screen.getByText("Add vehicle")).toBeInTheDocument();
  });
});

describe("SpecsPanel", () => {
  it("renders specs", () => {
    render(
      <SpecsPanel
        specs={{
          usable_capacity_kwh: 71.4,
          connectors: ["NACS", "J1772"],
          charging_curve: [{ soc: 0.1, power_kw: 150 }],
          baseline_kwh_per_km: null,
          catalog_baseline_kwh_per_km: 0.2,
          baseline_source: "catalog",
        }}
        units="imperial"
      />,
    );
    expect(screen.getByText("71.4 kWh")).toBeInTheDocument();
    expect(screen.getByText("NACS, J1772")).toBeInTheDocument();
    expect(screen.getByText("10%")).toBeInTheDocument();
    expect(screen.getByText("150 kW")).toBeInTheDocument();
  });

  it("says catalog specs were pre-filled only for a car with a catalog entry", () => {
    // A catalog car (the bZ): the API returns the catalog's consumption estimate.
    const catalogCar = {
      usable_capacity_kwh: 71,
      connectors: ["NACS", "CCS1", "J1772"],
      charging_curve: [{ soc: 0.1, power_kw: 150 }],
      baseline_kwh_per_km: null,
      catalog_baseline_kwh_per_km: 0.2,
      baseline_source: "catalog" as const,
    };
    const { unmount } = render(<SpecsPanel specs={catalogCar} units="imperial" />);
    expect(screen.getByTestId("specs-source-note")).toHaveTextContent(
      "Capacity, connectors and charging curve were pre-filled from the manufacturer catalog " +
        "when you connected this car. Use Edit specs to set your own values.",
    );
    unmount();

    // The user's own consumption on a catalog car doesn't change where the rest came from.
    const { unmount: unmountEdited } = render(
      <SpecsPanel
        specs={{ ...catalogCar, baseline_kwh_per_km: 0.18, baseline_source: "vehicle" }}
        units="imperial"
      />,
    );
    expect(screen.getByTestId("specs-source-note")).toHaveTextContent(/manufacturer catalog/);
    unmountEdited();

    // No catalog entry (the demo's Model Y): a neutral line.
    render(
      <SpecsPanel
        specs={{
          usable_capacity_kwh: 79,
          connectors: ["NACS", "J1772"],
          charging_curve: [{ soc: 0.1, power_kw: 250 }],
          baseline_kwh_per_km: 0.178,
          catalog_baseline_kwh_per_km: null,
          baseline_source: "vehicle",
        }}
        units="imperial"
      />,
    );
    const note = screen.getByTestId("specs-source-note");
    expect(note).toHaveTextContent(
      "These specs were set for this car. Use Edit specs to change them.",
    );
    expect(note).not.toHaveTextContent(/catalog/);
  });

  it("labels consumption by source", () => {
    const specs = {
      usable_capacity_kwh: 71.4,
      connectors: [],
      charging_curve: [],
      baseline_kwh_per_km: null,
      catalog_baseline_kwh_per_km: 0.2,
      baseline_source: "catalog" as const,
    };
    const { unmount } = render(<SpecsPanel specs={specs} units="metric" />);
    expect(screen.getByTestId("consumption-source")).toHaveTextContent("Catalog");
    unmount();
    render(
      <SpecsPanel
        specs={{ ...specs, baseline_kwh_per_km: 0.18, baseline_source: "vehicle" }}
        units="metric"
      />,
    );
    expect(screen.getByTestId("consumption-source")).toHaveTextContent("Your value");
  });

  it("says 'Not set' when capacity is unknown", () => {
    render(
      <SpecsPanel
        specs={{
          usable_capacity_kwh: null,
          connectors: [],
          charging_curve: [],
          baseline_kwh_per_km: null,
          catalog_baseline_kwh_per_km: null,
          baseline_source: null,
        }}
        units="imperial"
      />,
    );
    // Capacity, connectors, consumption and charging curve.
    expect(screen.getAllByText("Not set")).toHaveLength(4);
    expect(screen.getByText(/doesn.t report battery capacity/i)).toBeInTheDocument();
  });

  it("handles missing specs", () => {
    render(<SpecsPanel specs={null} units="imperial" />);
    expect(screen.getAllByText("Not set")).toHaveLength(4);
  });
});

describe("formatUtc", () => {
  it("formats ISO timestamps and passes through garbage", () => {
    expect(formatUtc("2026-11-06T18:52:00Z")).toBe("2026-11-06 18:52 UTC");
    expect(formatUtc("nope")).toBe("nope");
  });
});

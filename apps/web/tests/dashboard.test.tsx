import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { formatTimeAgo } from "@/components/dashboard/time-ago";
import { NoVehicle, VehicleStateView } from "@/components/dashboard/vehicle-state-view";
import { pickDashboardVehicle, type VehicleState, type VehicleSummary } from "@/lib/vehicles";

const vehicle = {
  id: "0b6c1f7e-2d3a-4c5b-8e9f-0a1b2c3d4e5f",
  make: "Toyota",
  model: "bZ XLE",
  year: 2026,
};

const fresh: VehicleState = {
  vehicle_id: vehicle.id,
  recorded_at: "2026-11-06T18:52:00Z",
  received_at: "2026-11-06T18:52:08Z",
  source: "smartcar",
  is_stale: false,
  signals: {
    soc_percent: 72,
    range_km: 296,
    odometer_km: 20082.5,
    is_charging: false,
    charging_power_kw: null,
  },
  signal_recorded_at: {
    soc_percent: "2026-11-06T18:52:00Z",
    range_km: "2026-11-06T18:51:00Z",
    odometer_km: "2026-11-06T18:50:00Z",
    is_charging: "2026-11-06T18:52:00Z",
  },
};

const awaiting: VehicleState = {
  vehicle_id: vehicle.id,
  recorded_at: null,
  received_at: null,
  source: null,
  is_stale: true,
  signals: {
    soc_percent: null,
    range_km: null,
    odometer_km: null,
    is_charging: null,
    charging_power_kw: null,
  },
  signal_recorded_at: {},
};

function card(name: string) {
  return screen.getByRole("region", { name });
}

describe("VehicleStateView", () => {
  it("renders each value with its unit, led by one last-update line (metric)", () => {
    render(<VehicleStateView vehicle={vehicle} state={fresh} units="metric" />);

    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("2026 Toyota bZ XLE");
    expect(card("Battery")).toHaveTextContent("72%");
    expect(card("Range")).toHaveTextContent("296km");
    expect(card("Range")).toHaveTextContent("Manufacturer estimate");
    expect(card("Odometer")).toHaveTextContent(`${(20083).toLocaleString()}km`);
    expect(card("Charging status")).toHaveTextContent("Not charging");

    // One line leads (P7-F19); readings from the same update carry no time of
    // their own (the car stamps signals seconds to minutes apart).
    const lead = screen.getByTestId("last-vehicle-update");
    expect(lead).toHaveTextContent(/^Last vehicle update · /);
    expect(lead.querySelector("time")).toHaveAttribute("datetime", fresh.recorded_at);
    expect(screen.queryByTestId("signal-updated-at")).not.toBeInTheDocument();
    expect(screen.queryByText(/As of/)).not.toBeInTheDocument();
    expect(screen.queryByTestId("stale-banner")).not.toBeInTheDocument();
    expect(screen.queryByTestId("awaiting-first-update")).not.toBeInTheDocument();
  });

  it("converts distances to miles for imperial users", () => {
    render(<VehicleStateView vehicle={vehicle} state={fresh} units="imperial" />);
    expect(card("Range")).toHaveTextContent("184mi");
    expect(card("Odometer")).toHaveTextContent(`${(12479).toLocaleString()}mi`);
  });

  it("shows charging power as unavailable when the car doesn't report it", () => {
    const charging = { ...fresh, signals: { ...fresh.signals, is_charging: true } };
    render(<VehicleStateView vehicle={vehicle} state={charging} units="metric" />);
    expect(card("Charging status")).toHaveTextContent("Charging");
    expect(card("Charging status")).toHaveTextContent("Charging power not reported");
  });

  it("shows charging power with its own timestamp, not the status timestamp", () => {
    // Power last reported in an earlier session; status is newer.
    const charging: VehicleState = {
      ...fresh,
      signals: { ...fresh.signals, is_charging: true, charging_power_kw: 7.2 },
      signal_recorded_at: {
        ...fresh.signal_recorded_at,
        is_charging: "2026-11-06T18:52:00Z",
        charging_power_kw: "2026-11-05T09:00:00Z",
      },
    };
    render(<VehicleStateView vehicle={vehicle} state={charging} units="metric" />);
    const power = within(card("Charging status")).getByTestId("charging-power");
    expect(power).toHaveTextContent("7.2 kW");
    // An earlier day keeps its date; the status is part of the latest update.
    expect(power.querySelector("time")).toHaveAttribute("datetime", "2026-11-05T09:00:00Z");
    expect(power).toHaveTextContent(/· updated Nov 5, /);
    expect(within(card("Charging status")).getAllByTestId("signal-updated-at")).toHaveLength(1);
  });

  it("names a reading's time only when it's older than the latest update", () => {
    const state: VehicleState = {
      ...fresh,
      signals: { ...fresh.signals, is_charging: true },
      signal_recorded_at: {
        ...fresh.signal_recorded_at,
        // 21 minutes before the latest update (18:52), same day.
        is_charging: "2026-11-06T18:31:00Z",
      },
    };
    render(<VehicleStateView vehicle={vehicle} state={state} units="metric" />);
    const time = within(card("Charging status")).getByTestId("signal-updated-at");
    expect(time).toHaveAttribute("datetime", "2026-11-06T18:31:00Z");
    expect(time).toHaveTextContent(/^Charging status updated at /);
    // Range is 1 minute older and Odometer 2: the same update.
    expect(within(card("Range")).queryByTestId("signal-updated-at")).not.toBeInTheDocument();
    expect(within(card("Odometer")).queryByTestId("signal-updated-at")).not.toBeInTheDocument();
  });

  it("keeps every reading's exact time in a keyboard-reachable disclosure", () => {
    render(<VehicleStateView vehicle={vehicle} state={fresh} units="metric" />);
    const details = screen.getByTestId("reading-times");
    expect(details.tagName).toBe("DETAILS");
    expect(details).not.toHaveAttribute("open");
    const summary = within(details).getByText("Reading times");
    expect(summary.closest("summary")).not.toBeNull();
    const terms = within(details)
      .getAllByRole("term")
      .map((t) => t.textContent);
    // Only readings that exist, in display order.
    expect(terms).toEqual(["Battery", "Range", "Odometer", "Charging status"]);
    const times = Array.from(details.querySelectorAll("time")).map((t) => t.dateTime);
    expect(times).toEqual([
      "2026-11-06T18:52:00Z",
      "2026-11-06T18:51:00Z",
      "2026-11-06T18:50:00Z",
      "2026-11-06T18:52:00Z",
    ]);
  });

  it("says a missing signal is not reported instead of showing a number", () => {
    const partial: VehicleState = {
      ...fresh,
      signals: { ...fresh.signals, range_km: null },
      signal_recorded_at: { soc_percent: "2026-11-06T18:52:00Z" },
    };
    render(<VehicleStateView vehicle={vehicle} state={partial} units="metric" />);
    expect(card("Range")).toHaveTextContent("Not reported");
    expect(card("Range").querySelector("time")).toBeNull();
  });

  it("shows the stale banner when data is stale", () => {
    render(
      <VehicleStateView vehicle={vehicle} state={{ ...fresh, is_stale: true }} units="metric" />,
    );
    const banner = screen.getByTestId("stale-banner");
    expect(banner).toHaveTextContent(/Your car hasn't reported recently/);
    // The time is in the lead line already, not repeated here (P7-F19).
    expect(banner.querySelector("time")).toBeNull();
    // Values are still shown, just flagged.
    expect(card("Battery")).toHaveTextContent("72%");
    // The user can ask for one live read to fill a webhook gap (ADR 0010).
    expect(within(banner).getByRole("button", { name: "Refresh" })).toBeEnabled();
  });

  it("marks fresh data with a green 'Up to date' pill and stale data with a yellow one", () => {
    const { unmount } = render(<VehicleStateView vehicle={vehicle} state={fresh} units="metric" />);
    expect(screen.getByText("Up to date")).toHaveAttribute("data-freshness", "fresh");
    unmount();
    render(
      <VehicleStateView vehicle={vehicle} state={{ ...fresh, is_stale: true }} units="metric" />,
    );
    expect(screen.getByText("Not recent")).toHaveAttribute("data-freshness", "stale");
  });

  it("shows the owner's car illustration, silver for light and dark purple for dark", () => {
    render(<VehicleStateView vehicle={vehicle} state={fresh} units="metric" />);
    const figure = screen.getByTestId("vehicle-illustration");
    expect(figure).toHaveAttribute("aria-hidden");
    const light = figure.querySelector('img[data-car="light"]');
    const dark = figure.querySelector('img[data-car="dark"]');
    // Both in the markup; the .dark class on <html> picks one (ADR 0014).
    expect(light).toHaveClass("block", "dark:hidden");
    expect(dark).toHaveClass("hidden", "dark:block");
    expect(light).toHaveAttribute("alt", "");
    expect(light?.getAttribute("srcset")).toContain("/vehicles/car-light-1280.webp 1280w");
    expect(dark?.getAttribute("srcset")).toContain("/vehicles/car-dark-640.webp 640w");
    // The hero is above the fold.
    expect(light).toHaveAttribute("loading", "eager");
  });

  it("shows a battery under 30% in red", () => {
    const low = { ...fresh, signals: { ...fresh.signals, soc_percent: 29 } };
    render(<VehicleStateView vehicle={vehicle} state={low} units="metric" />);
    expect(card("Battery")).toHaveAttribute("data-low", "true");
    expect(screen.getByTestId("charge-meter")).toHaveClass("bg-destructive");
  });

  it("keeps a battery at 30% neutral", () => {
    const ok = { ...fresh, signals: { ...fresh.signals, soc_percent: 30 } };
    render(<VehicleStateView vehicle={vehicle} state={ok} units="metric" />);
    expect(card("Battery")).not.toHaveAttribute("data-low");
    expect(screen.getByTestId("charge-meter")).toHaveClass("bg-foreground");
  });

  it("turns charging and a plugged-in cable green, with a readable charging detail", () => {
    const charging: VehicleState = {
      ...fresh,
      signals: {
        ...fresh.signals,
        is_charging: true,
        cable_connected: true,
        charging_status_detail: "WAITING_FOR_SCHEDULE",
      },
      signal_recorded_at: {
        ...fresh.signal_recorded_at,
        cable_connected: "2026-11-06T18:40:00Z",
        charging_status_detail: "2026-11-06T18:52:00Z",
      },
    };
    render(<VehicleStateView vehicle={vehicle} state={charging} units="metric" />);
    expect(card("Charging status")).toHaveAttribute("data-tone", "success");
    expect(within(card("Charging status")).getByTestId("charging-detail")).toHaveTextContent(
      "Waiting for schedule",
    );
    expect(card("Cable")).toHaveAttribute("data-tone", "success");
    expect(card("Cable")).toHaveTextContent("Plugged in");
    // 12 minutes before the latest update: an exception, so it shows.
    expect(within(card("Cable")).getByTestId("signal-updated-at")).toHaveAttribute(
      "datetime",
      "2026-11-06T18:40:00Z",
    );
    expect(screen.getByTestId("charge-meter")).toHaveClass("bg-success");
  });

  it("shows an unplugged cable and no repeated detail when not charging", () => {
    const parked: VehicleState = {
      ...fresh,
      signals: { ...fresh.signals, cable_connected: false, charging_status_detail: "NOT_CHARGING" },
    };
    render(<VehicleStateView vehicle={vehicle} state={parked} units="metric" />);
    expect(card("Charging status")).toHaveAttribute("data-tone", "neutral");
    expect(card("Cable")).toHaveTextContent("Unplugged");
    expect(card("Cable")).toHaveAttribute("data-tone", "neutral");
    expect(screen.queryByTestId("charging-detail")).not.toBeInTheDocument();
  });

  it("never claims the car doesn't offer a signal it just hasn't reported", () => {
    // supported_signals can be incomplete (a failed capability read plus the
    // codes seen so far), so absence stays "not reported" (Codex on #96).
    const charging = { ...fresh, signals: { ...fresh.signals, is_charging: true } };
    render(<VehicleStateView vehicle={vehicle} state={charging} units="metric" />);
    expect(within(card("Charging status")).getByTestId("charging-power")).toHaveTextContent(
      "Charging power not reported",
    );
    expect(card("Cable")).toHaveTextContent("Not reported");
    expect(screen.queryByText(/not provided/i)).not.toBeInTheDocument();
  });

  it("shows the charging detail without a time when it's part of the latest update", () => {
    const state: VehicleState = {
      ...fresh,
      signals: { ...fresh.signals, is_charging: false, charging_status_detail: "FULLY_CHARGED" },
      signal_recorded_at: {
        ...fresh.signal_recorded_at,
        is_charging: "2026-11-06T18:52:00Z",
        charging_status_detail: "2026-11-06T18:50:00Z",
      },
    };
    render(<VehicleStateView vehicle={vehicle} state={state} units="metric" />);
    const detail = within(card("Charging status")).getByTestId("charging-detail");
    expect(detail).toHaveTextContent("Fully charged");
    expect(detail.querySelector("time")).toBeNull();
  });

  it("gives an older charging detail its own time", () => {
    const state: VehicleState = {
      ...fresh,
      signals: { ...fresh.signals, is_charging: false, charging_status_detail: "FULLY_CHARGED" },
      signal_recorded_at: {
        ...fresh.signal_recorded_at,
        is_charging: "2026-11-06T18:30:00Z",
        charging_status_detail: "2026-11-06T18:29:00Z",
      },
    };
    render(<VehicleStateView vehicle={vehicle} state={state} units="metric" />);
    const detail = within(card("Charging status")).getByTestId("charging-detail");
    expect(detail).toHaveTextContent(/^Fully charged · updated at /);
    expect(detail.querySelector("time")).toHaveAttribute("datetime", "2026-11-06T18:29:00Z");
  });

  it("hides a charging detail older than the status: it may be from an earlier session", () => {
    const state: VehicleState = {
      ...fresh,
      signals: { ...fresh.signals, is_charging: true, charging_status_detail: "FULLY_CHARGED" },
      signal_recorded_at: {
        ...fresh.signal_recorded_at,
        is_charging: "2026-11-06T18:52:00Z",
        charging_status_detail: "2026-11-06T12:00:00Z",
      },
    };
    render(<VehicleStateView vehicle={vehicle} state={state} units="metric" />);
    expect(card("Charging status")).toHaveTextContent("Charging");
    expect(screen.queryByTestId("charging-detail")).not.toBeInTheDocument();
  });

  it("shows the demo account a neutral simulated-data note instead of the stale banner", () => {
    render(
      <VehicleStateView
        vehicle={vehicle}
        state={{ ...fresh, is_stale: true, source: "simulated" }}
        units="metric"
        demo
      />,
    );
    const note = screen.getByTestId("demo-data-note");
    expect(note).toHaveTextContent(/^Simulated data, refreshed daily\.$/);
    expect(screen.getByTestId("last-vehicle-update")).toBeInTheDocument();
    expect(screen.getByText("Simulated data")).toHaveAttribute("data-freshness", "simulated");
    expect(screen.queryByTestId("stale-banner")).not.toBeInTheDocument();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    // The demo account can't call Smartcar, so it isn't offered Refresh.
    expect(screen.queryByRole("button", { name: "Refresh" })).not.toBeInTheDocument();
    expect(card("Battery")).toHaveTextContent("72%");
  });

  it("shows the demo account no note while its data is fresh", () => {
    render(<VehicleStateView vehicle={vehicle} state={fresh} units="metric" demo />);
    expect(screen.queryByTestId("demo-data-note")).not.toBeInTheDocument();
  });

  it("offers no Refresh while data is fresh", () => {
    render(<VehicleStateView vehicle={vehicle} state={fresh} units="metric" />);
    expect(screen.queryByRole("button", { name: "Refresh" })).not.toBeInTheDocument();
  });

  it("shows the awaiting-first-update state with no cards", () => {
    render(<VehicleStateView vehicle={vehicle} state={awaiting} units="imperial" />);
    expect(screen.getByTestId("awaiting-first-update")).toHaveTextContent(
      "Connected — awaiting first update from your vehicle.",
    );
    expect(screen.queryByTestId("stale-banner")).not.toBeInTheDocument();
    expect(screen.queryByRole("region", { name: "Battery" })).not.toBeInTheDocument();
    expect(
      within(screen.getByTestId("awaiting-first-update")).getByRole("button", { name: "Refresh" }),
    ).toBeInTheDocument();
  });

  it("links to Plan a trip, Find chargers and the vehicle (sentence case)", () => {
    render(<VehicleStateView vehicle={vehicle} state={fresh} units="metric" />);
    const nav = screen.getByRole("navigation", { name: "Quick links" });
    expect(within(nav).getByRole("link", { name: "Plan a trip" })).toHaveAttribute("href", "/trips");
    expect(within(nav).getByRole("link", { name: "Find chargers" })).toHaveAttribute(
      "href",
      "/charging",
    );
    expect(within(nav).getByRole("link", { name: "View vehicle" })).toHaveAttribute(
      "href",
      `/garage/${vehicle.id}`,
    );
  });
});

describe("NoVehicle", () => {
  it("links to the Garage", () => {
    render(<NoVehicle />);
    expect(screen.getByRole("heading", { name: "No vehicle connected" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Go to Garage" })).toHaveAttribute("href", "/garage");
  });
});

describe("pickDashboardVehicle", () => {
  const v = (id: string, status: VehicleSummary["connection_status"] = "connected") => ({
    id,
    connection_status: status,
  });

  it("prefers the primary vehicle when it is connected", () => {
    expect(pickDashboardVehicle([v("a"), v("b")], "b")?.id).toBe("b");
  });

  it("falls back to the most recent connected vehicle", () => {
    expect(pickDashboardVehicle([v("a"), v("b")], null)?.id).toBe("a");
    expect(pickDashboardVehicle([v("a"), v("b")], "missing")?.id).toBe("a");
    expect(pickDashboardVehicle([v("a"), v("b", "disconnected")], "b")?.id).toBe("a");
  });

  it("returns null when nothing is connected", () => {
    expect(pickDashboardVehicle([], null)).toBeNull();
    expect(pickDashboardVehicle([v("a", "pending")], "a")).toBeNull();
  });
});

describe("formatTimeAgo", () => {
  const now = Date.parse("2026-11-06T20:00:00Z");
  it("formats relative times", () => {
    const rtf = new Intl.RelativeTimeFormat(undefined, { numeric: "auto" });
    expect(formatTimeAgo("2026-11-06T19:40:00Z", now)).toBe(rtf.format(-20, "minute"));
    expect(formatTimeAgo("2026-11-06T17:00:00Z", now)).toBe(rtf.format(-3, "hour"));
    expect(formatTimeAgo("2026-11-03T20:00:00Z", now)).toBe(rtf.format(-3, "day"));
  });
  it("returns the input for a bad timestamp", () => {
    expect(formatTimeAgo("nope", now)).toBe("nope");
  });
});

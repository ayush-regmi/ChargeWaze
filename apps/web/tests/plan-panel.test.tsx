import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { useState } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { PlanPanel } from "@/app/(app)/trips/_components/plan-panel";
import { TripPlanner } from "@/app/(app)/trips/_components/trip-planner";
import type { MapViewProps } from "@/components/map/types";
import type { Preferences } from "@/components/profile/preferences";
import type { PlanOutcome, PlanResponse } from "@/lib/plan-format";
import { EMPTY_TRIP } from "@/lib/trip-url";

import { feasiblePlan, infeasiblePlan, TRIP_ID, VEHICLE_ID } from "./trip-fixture";

const planActions = vi.hoisted(() => ({ planTrip: vi.fn(), saveTrip: vi.fn() }));
vi.mock("@/app/(app)/trips/_components/plan-actions", () => planActions);
const tripActions = vi.hoisted(() => ({ getDirections: vi.fn(), getStationsAlongRoute: vi.fn() }));
vi.mock("@/app/(app)/trips/_components/actions", () => tripActions);
vi.mock("@/components/places/actions", () => ({ suggestPlaces: vi.fn(), retrievePlace: vi.fn() }));
const mapProps = vi.fn();
vi.mock("@/components/map/lazy-map-view", () => ({
  LazyMapView: (props: MapViewProps) => {
    mapProps(props);
    return <div data-testid="map-stub" />;
  },
}));

const FREDERICK = { lat: 39.3847, lon: -77.4055, label: "Tesla Supercharger" };
const TORONTO = { lat: 43.6479, lon: -79.3835, label: "Toronto" };
const PREFS: Preferences = {
  units: "imperial",
  reserve_soc: 0.15,
  preferred_charge_to: 0.8,
  max_detour_minutes: 20,
  preferred_networks: ["EVgo"],
  primary_vehicle_id: null,
};
/** Two points on the equator, 0° and 2° east (precision-6 polyline). */
const EQUATOR_LINE = "???_gayB";
const feasible = () => feasiblePlan() as unknown as PlanResponse;
const infeasible = () => infeasiblePlan() as unknown as PlanResponse;

function Harness({
  initial = null,
  vehicleId = VEHICLE_ID,
}: {
  initial?: PlanOutcome | null;
  vehicleId?: string | null;
}) {
  // Keeps the outcome like TripPlanner does.
  const [outcome, setOutcome] = useState(initial);
  return (
    <PlanPanel
      vehicleId={vehicleId}
      vehicleTitle="2026 Toyota bZ"
      origin={FREDERICK}
      destination={TORONTO}
      routeIndex={0}
      routeName="Route A"
      preferences={PREFS}
      units="imperial"
      outcome={outcome}
      request={null}
      onOutcome={(o) => setOutcome(o)}
      signInHref="/sign-in?next=%2Ftrips"
    />
  );
}

beforeEach(() => {
  planActions.planTrip.mockReset();
  planActions.saveTrip.mockReset();
  mapProps.mockReset();
});

describe("PlanPanel", () => {
  it("asks to connect a vehicle when there is none", () => {
    render(<Harness vehicleId={null} />);
    expect(screen.queryByRole("button", { name: "Plan charging stops" })).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Connect a vehicle" })).toHaveAttribute(
      "href",
      "/garage",
    );
  });

  it("plans the route and shows stops, totals and assumptions", async () => {
    planActions.planTrip.mockResolvedValue({ kind: "plan", plan: feasible() });
    render(<Harness />);
    fireEvent.click(screen.getByRole("button", { name: "Plan charging stops" }));

    const result = await screen.findByTestId("plan-result");
    expect(planActions.planTrip).toHaveBeenCalledWith({
      vehicleId: VEHICLE_ID,
      origin: FREDERICK,
      destination: TORONTO,
      routeIndex: 0,
      preferences: null,
      startingSocOverride: null,
    });
    expect(result).toHaveAttribute("data-status", "feasible");
    expect(within(result).getByTestId("plan-headline")).toHaveTextContent("1 recommended stop");
    expect(result).toHaveTextContent("Arrive with 15% · 465 mi");
    const stop = within(result).getByTestId("plan-stop");
    expect(within(stop).getByTestId("plan-stop-soc")).toHaveTextContent("16% → 61%");
    expect(stop).toHaveTextContent("charge 15 min");
    expect(stop).toHaveTextContent("detour 2 min (estimate)");
    expect(within(stop).getByRole("link", { name: "Example station" })).toHaveAttribute(
      "href",
      expect.stringContaining("/charging/"),
    );
    const totals = within(result).getByTestId("plan-totals");
    expect(totals).toHaveTextContent("Total time9 h 43 min");
    expect(totals).toHaveTextContent("Detours (estimate)8 min");
    expect(totals).toHaveTextContent("Extra time at stops");
    expect(totals).not.toHaveTextContent("Stop overhead");
    // The starting battery sits beside the summary, with where it came from.
    const soc = within(result).getByTestId("plan-starting-soc");
    expect(soc).toHaveTextContent("Starting battery·90%·Edit");
    expect(soc).toHaveTextContent("Reported by vehicle");
    expect(within(result).getByRole("heading", { name: "Open directions" })).toBeInTheDocument();
    const assumptions = within(result).getByTestId("plan-assumptions");
    expect(assumptions).toHaveTextContent("derived from published figures, not measured");
    expect(assumptions).toHaveTextContent("3 with unknown power");
    expect(screen.getByRole("button", { name: "Adjust plan" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Plan again" })).not.toBeInTheDocument();
    const google = within(result).getByRole("link", { name: "Open in Google Maps" });
    expect(new URL(google.getAttribute("href")!).searchParams.get("waypoints")).toBe(
      "40.273200,-76.886700",
    );
    expect(within(result).getByRole("link", { name: "Open in Apple Maps" })).toBeInTheDocument();
  });

  it("shows an infeasible plan prominently with its reason and no totals", () => {
    render(<Harness initial={{ kind: "plan", plan: infeasible() }} />);
    const alert = screen.getByRole("alert");
    expect(alert).toHaveTextContent(
      "There's a gap between chargers on this route that your charge limit can't cover.",
    );
    expect(alert).toHaveTextContent(
      "Even charged to your 80% limit at the last stop before it, you'd drop below your 15% minimum.",
    );
    expect(within(alert).getByTestId("plan-infeasible-stretch")).toHaveTextContent(
      "From 256 mi to 398 mi along the route: crossing it needs 79%, and you'd have 80%.",
    );
    expect(alert).not.toHaveTextContent("Not feasible");
    // No other route in this harness, so only raising the 80% limit is offered,
    // and it opens the adjust form at the charge-to field.
    expect(within(alert).queryByRole("button", { name: "Choose another route" })).toBeNull();
    fireEvent.click(within(alert).getByRole("button", { name: "Raise your charge limit" }));
    expect(screen.getByRole("form", { name: "Adjust plan" })).toBeVisible();
    expect(screen.queryByTestId("plan-totals")).not.toBeInTheDocument();
    expect(screen.queryByTestId("plan-stop")).not.toBeInTheDocument();
    expect(screen.queryByTestId("open-in-maps")).not.toBeInTheDocument();
  });

  it("prompts for the starting charge and re-plans with the override", async () => {
    planActions.planTrip.mockResolvedValue({ kind: "plan", plan: feasible() });
    render(
      <Harness
        initial={{ kind: "soc_required", lastSoc: 0.64, lastRecordedAt: "2026-11-07T10:01:00Z" }}
      />,
    );
    const prompt = screen.getByTestId("plan-soc-prompt");
    expect(prompt).toHaveTextContent("64%");
    const input = within(prompt).getByLabelText("Starting battery (%)");
    expect(input).toHaveValue("64");

    fireEvent.change(input, { target: { value: "120" } });
    fireEvent.click(within(prompt).getByRole("button", { name: "Plan with this charge" }));
    expect(within(prompt).getByRole("alert")).toHaveTextContent("between 0 and 100");
    expect(planActions.planTrip).not.toHaveBeenCalled();

    fireEvent.change(input, { target: { value: "90" } });
    fireEvent.click(within(prompt).getByRole("button", { name: "Plan with this charge" }));
    await screen.findByTestId("plan-result");
    expect(planActions.planTrip).toHaveBeenCalledWith(
      expect.objectContaining({ startingSocOverride: 0.9 }),
    );
  });

  it("says there is no reading when the car never reported one", () => {
    render(<Harness initial={{ kind: "soc_required", lastSoc: null, lastRecordedAt: null }} />);
    expect(screen.getByTestId("plan-soc-prompt")).toHaveTextContent(
      "We don't have a battery reading from your car.",
    );
    expect(screen.getByLabelText("Starting battery (%)")).toHaveValue("");
  });

  it("names missing vehicle specs and links to the Garage", () => {
    render(
      <Harness initial={{ kind: "specs_incomplete", missing: ["charging_curve", "connectors"] }} />,
    );
    expect(screen.getByRole("alert")).toHaveTextContent(
      "missing charging curve, charging connectors",
    );
    expect(screen.getByRole("link", { name: "Add them in the Garage" })).toHaveAttribute(
      "href",
      `/garage/${VEHICLE_ID}`,
    );
  });

  it("retries a provider error, and offers sign-in when the session ended", async () => {
    planActions.planTrip.mockResolvedValue({ kind: "plan", plan: feasible() });
    const { unmount } = render(
      <Harness initial={{ kind: "error", code: "STATIONS_UNREACHABLE" }} />,
    );
    expect(screen.getByRole("alert")).toHaveTextContent("charger directory isn't responding");
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    await screen.findByTestId("plan-result");
    unmount();

    render(<Harness initial={{ kind: "error", code: "UNAUTHENTICATED" }} />);
    expect(screen.getByRole("link", { name: "Sign in" })).toHaveAttribute(
      "href",
      "/sign-in?next=%2Ftrips",
    );
  });

  it("says when the plan limit is hit and when to try again", async () => {
    planActions.planTrip.mockResolvedValue({ kind: "plan", plan: feasible() });
    render(<Harness initial={{ kind: "rate_limited", retryAfterSeconds: 95 }} />);
    const alert = screen.getByRole("alert");
    expect(alert).toHaveTextContent("Too many trip plans in a short time. Try again in 2 minutes.");
    expect(alert).not.toHaveTextContent("Couldn't plan this trip");
    fireEvent.click(within(alert).getByRole("button", { name: "Try again" }));
    await screen.findByTestId("plan-result");
  });

  it("re-plans with only the changed preferences and keeps an override", async () => {
    planActions.planTrip.mockResolvedValue({ kind: "plan", plan: infeasible() });
    render(<Harness initial={{ kind: "plan", plan: feasible() }} />);
    fireEvent.click(screen.getByRole("button", { name: "Adjust plan" }));
    const form = screen.getByRole("form", { name: "Adjust plan" });

    fireEvent.change(within(form).getByLabelText("Reserve (%)"), { target: { value: "80" } });
    fireEvent.click(within(form).getByRole("button", { name: "Update plan" }));
    expect(within(form).getByRole("alert")).toHaveTextContent("lower than the charge-to");
    expect(planActions.planTrip).not.toHaveBeenCalled();

    fireEvent.change(within(form).getByLabelText("Reserve (%)"), { target: { value: "50" } });
    fireEvent.change(within(form).getByLabelText("Charge to (%)"), { target: { value: "55" } });
    fireEvent.change(within(form).getByLabelText("Starting battery (%)"), {
      target: { value: "70" },
    });
    fireEvent.click(within(form).getByRole("button", { name: "Update plan" }));
    await waitFor(() => expect(screen.getByTestId("plan-infeasible")).toBeInTheDocument());
    expect(planActions.planTrip).toHaveBeenCalledWith(
      expect.objectContaining({
        preferences: { reserve_soc: 0.5, preferred_charge_to: 0.55 },
        startingSocOverride: 0.7,
      }),
    );
  });

  it("reopens the starting battery from Edit and marks the new plan as entered manually", async () => {
    const manual = { ...feasible(), starting_soc: 0.67, starting_soc_source: "override" as const };
    planActions.planTrip.mockResolvedValue({ kind: "plan", plan: manual });
    render(<Harness initial={{ kind: "plan", plan: feasible() }} />);
    fireEvent.click(screen.getByRole("button", { name: "Edit starting battery" }));

    const prompt = screen.getByTestId("plan-soc-prompt");
    expect(prompt).not.toHaveTextContent("too old");
    const input = within(prompt).getByLabelText("Starting battery (%)");
    expect(input).toHaveValue("90");
    fireEvent.click(within(prompt).getByRole("button", { name: "Cancel" }));
    expect(screen.getByTestId("plan-result")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Edit starting battery" }));
    fireEvent.change(screen.getByLabelText("Starting battery (%)"), { target: { value: "67" } });
    fireEvent.click(screen.getByRole("button", { name: "Plan with this charge" }));
    const soc = await screen.findByTestId("plan-starting-soc");
    expect(soc).toHaveTextContent("67%");
    expect(soc).toHaveTextContent("Entered manually");
    expect(planActions.planTrip).toHaveBeenCalledWith(
      expect.objectContaining({ startingSocOverride: 0.67 }),
    );
  });

  it("offers Change starting charge for a reserve problem and opens the battery input", () => {
    const plan = infeasible();
    plan.reason = {
      code: "RESERVE_SOC_UNREACHABLE",
      message: "solver text",
      // From the start: a higher starting charge can cover it.
      limiting_segment: {
        ...plan.reason!.limiting_segment!,
        from_km: 0,
        required_soc: 0.95,
        available_soc: 0.8,
      },
    };
    render(<Harness initial={{ kind: "plan", plan }} />);
    const alert = screen.getByRole("alert");
    expect(alert).toHaveTextContent("This route would take you below your 15% minimum.");
    expect(alert).not.toHaveTextContent("solver text");
    fireEvent.click(within(alert).getByRole("button", { name: "Change starting charge" }));
    expect(screen.getByTestId("plan-soc-prompt")).toBeInTheDocument();
  });

  it("leads with another route when the stretch needs more than a full battery", () => {
    const plan = infeasible();
    plan.reason = {
      code: "RESERVE_SOC_UNREACHABLE",
      message: "solver text",
      limiting_segment: {
        ...plan.reason!.limiting_segment!,
        from_km: 0,
        required_soc: 1.05,
        available_soc: 0.65,
      },
    };
    render(<Harness initial={{ kind: "plan", plan }} />);
    const alert = screen.getByRole("alert");
    expect(alert).toHaveTextContent("105% (more than a full battery)");
    expect(within(alert).queryByRole("button", { name: "Change starting charge" })).toBeNull();
    expect(within(alert).queryByRole("button", { name: "Raise your charge limit" })).toBeNull();
    // One route in this harness, so Adjust plan is the only (and primary) action.
    expect(within(alert).getAllByRole("button").map((b) => b.textContent)).toEqual([
      "Adjust plan",
    ]);
  });

  it("saves the trip and links to it", async () => {
    planActions.saveTrip.mockResolvedValue({ ok: true });
    render(<Harness initial={{ kind: "plan", plan: feasible() }} />);
    fireEvent.click(screen.getByRole("button", { name: "Save trip" }));
    expect(await screen.findByRole("link", { name: "View trip" })).toHaveAttribute(
      "href",
      `/trips/${TRIP_ID}`,
    );
    expect(planActions.saveTrip).toHaveBeenCalledWith(TRIP_ID);
  });

  it("shows a save error", async () => {
    planActions.saveTrip.mockResolvedValue({ ok: false, error: "UNKNOWN" });
    render(<Harness initial={{ kind: "plan", plan: feasible() }} />);
    fireEvent.click(screen.getByRole("button", { name: "Save trip" }));
    expect(await screen.findByText("Couldn't save this trip. Try again.")).toBeInTheDocument();
  });
});

describe("TripPlanner with a plan", () => {
  const routes = [0, 1].map((index) => ({
    index,
    geometry_polyline6: EQUATOR_LINE,
    distance_m: 222_000,
    duration_s: 9000,
    summary: null,
    countries: ["US"],
  }));

  beforeEach(() => {
    tripActions.getDirections.mockResolvedValue({ routes, noRouteReason: null });
    tripActions.getStationsAlongRoute.mockResolvedValue({
      items: [],
      totalResults: 0,
      unknownPowerCount: 0,
      truncated: false,
    });
  });

  function renderPlanner() {
    return render(
      <TripPlanner
        initial={{ ...EMPTY_TRIP, origin: FREDERICK, destination: TORONTO }}
        units="imperial"
        vehicle={{ id: VEHICLE_ID, title: "2026 Toyota bZ", connectors: ["NACS"] }}
        preferences={PREFS}
      />,
    );
  }

  const lastMap = () => mapProps.mock.calls[mapProps.mock.calls.length - 1][0] as MapViewProps;

  it("puts the plan's stops on the map, labelled with arrival → departure charge", async () => {
    planActions.planTrip.mockResolvedValue({ kind: "plan", plan: feasible() });
    renderPlanner();
    fireEvent.click(await screen.findByRole("button", { name: "Plan charging stops" }));
    await screen.findByTestId("plan-result");
    expect(lastMap().stations).toEqual([
      expect.objectContaining({ kind: "stop", label: "16% → 61%" }),
    ]);
    expect(lastMap().selectedRouteTone).toBe("default");
    expect(lastMap().segments).toEqual([]);
  });

  it("greys the route and draws the limiting segment for an infeasible plan", async () => {
    const plan = infeasible();
    plan.route = { ...plan.route!, geometry_polyline6: EQUATOR_LINE, distance_km: 700 };
    planActions.planTrip.mockResolvedValue({ kind: "plan", plan });
    renderPlanner();
    fireEvent.click(await screen.findByRole("button", { name: "Plan charging stops" }));
    await screen.findByTestId("plan-infeasible");
    expect(lastMap().selectedRouteTone).toBe("infeasible");
    expect(lastMap().segments).toHaveLength(1);
    expect(lastMap().segments![0].coordinates.length).toBeGreaterThanOrEqual(2);
  });

  it("draws the selected route from the plan's own geometry", async () => {
    // Mapbox answered the planner with a different line than the one listed.
    const PLAN_LINE = "_ibE?_ibE_ibE";
    const plan = feasible();
    plan.route = { ...plan.route!, geometry_polyline6: PLAN_LINE };
    planActions.planTrip.mockResolvedValue({ kind: "plan", plan });
    renderPlanner();
    await screen.findByRole("button", { name: "Plan charging stops" });
    expect(lastMap().routes!.map((r) => r.geometry_polyline6)).toEqual([
      EQUATOR_LINE,
      EQUATOR_LINE,
    ]);

    fireEvent.click(screen.getByRole("button", { name: "Plan charging stops" }));
    await screen.findByTestId("plan-result");
    expect(lastMap().selectedRouteIndex).toBe(0);
    // Route A (planned) uses the plan's line; Route B is unchanged.
    expect(lastMap().routes).toEqual([
      { index: 0, geometry_polyline6: PLAN_LINE },
      { index: 1, geometry_polyline6: EQUATOR_LINE },
    ]);
  });

  it("restores a route's plan settings after switching routes and back", async () => {
    planActions.planTrip.mockResolvedValue({ kind: "plan", plan: feasible() });
    renderPlanner();
    fireEvent.click(await screen.findByRole("button", { name: "Plan charging stops" }));
    await screen.findByTestId("plan-result");

    fireEvent.click(screen.getByRole("button", { name: "Adjust plan" }));
    const form = () => screen.getByRole("form", { name: "Adjust plan" });
    fireEvent.change(within(form()).getByLabelText("Reserve (%)"), { target: { value: "20" } });
    fireEvent.change(within(form()).getByLabelText("Starting battery (%)"), {
      target: { value: "70" },
    });
    fireEvent.click(within(form()).getByRole("button", { name: "Update plan" }));
    await waitFor(() => expect(planActions.planTrip).toHaveBeenCalledTimes(2));
    await screen.findByTestId("plan-result");
    const settings = { preferences: { reserve_soc: 0.2 }, startingSocOverride: 0.7 };
    expect(planActions.planTrip).toHaveBeenLastCalledWith(expect.objectContaining(settings));

    fireEvent.click(screen.getByRole("button", { name: /Route B/ }));
    await screen.findByRole("heading", { name: "Charging plan for Route B" });
    fireEvent.click(screen.getByRole("button", { name: /Route A/ }));
    await screen.findByRole("heading", { name: "Charging plan for Route A" });

    // The form shows what the displayed plan used, not the profile defaults.
    fireEvent.click(screen.getByRole("button", { name: "Adjust plan" }));
    expect(within(form()).getByLabelText("Reserve (%)")).toHaveValue("20");
    expect(within(form()).getByLabelText("Starting battery (%)")).toHaveValue("70");

    fireEvent.click(within(form()).getByRole("button", { name: "Update plan" }));
    await waitFor(() => expect(planActions.planTrip).toHaveBeenCalledTimes(3));
    expect(planActions.planTrip).toHaveBeenLastCalledWith(
      expect.objectContaining({ ...settings, routeIndex: 0 }),
    );
  });

  it("shows the recommended stop count on the planned route's card", async () => {
    planActions.planTrip.mockResolvedValue({ kind: "plan", plan: feasible() });
    renderPlanner();
    fireEvent.click(await screen.findByRole("button", { name: "Plan charging stops" }));
    await screen.findByTestId("plan-result");
    const a = screen.getByRole("button", { name: /Route A/ });
    expect(within(a).getByTestId("route-recommended-stops")).toHaveTextContent(
      "1 recommended stop",
    );
    const b = screen.getByRole("button", { name: /Route B/ });
    expect(within(b).queryByTestId("route-recommended-stops")).toBeNull();
  });

  it("moves focus to another route from an infeasible plan", async () => {
    planActions.planTrip.mockResolvedValue({ kind: "plan", plan: infeasible() });
    renderPlanner();
    fireEvent.click(await screen.findByRole("button", { name: "Plan charging stops" }));
    const alert = await screen.findByTestId("plan-infeasible");
    expect(
      within(screen.getByRole("button", { name: /Route A/ })).getByTestId("route-recommended-stops"),
    ).toHaveTextContent("No plan works on this route");
    fireEvent.click(within(alert).getByRole("button", { name: "Choose another route" }));
    expect(screen.getByRole("button", { name: /Route B/ })).toHaveFocus();
  });

  it("keeps each route's plan to itself", async () => {
    planActions.planTrip.mockResolvedValue({ kind: "plan", plan: feasible() });
    renderPlanner();
    fireEvent.click(await screen.findByRole("button", { name: "Plan charging stops" }));
    await screen.findByTestId("plan-result");

    fireEvent.click(screen.getByRole("button", { name: /Route B/ }));
    expect(await screen.findByRole("heading", { name: "Charging plan for Route B" })).toBeVisible();
    expect(screen.queryByTestId("plan-result")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Plan charging stops" })).toBeInTheDocument();
  });
});

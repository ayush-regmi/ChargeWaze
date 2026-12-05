import { render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const getDrivingDirections = vi.hoisted(() => vi.fn());
vi.mock("@/components/stations/directions-actions", () => ({ getDrivingDirections }));
// The map itself is covered elsewhere; here, what it is asked to draw.
vi.mock("@/components/map/lazy-map-view", () => ({
  LazyMapView: (props: { label: string; routes: unknown[]; center: unknown; centerTone: string }) => (
    <div
      data-testid="map-stub"
      aria-label={props.label}
      data-routes={props.routes.length}
      data-center={JSON.stringify(props.center)}
      data-tone={props.centerTone}
    />
  ),
}));

import { formatDriveTime, StationDirections } from "@/components/stations/station-directions";

import { clearGeolocationStub, stubGeolocation } from "./geolocation-stub";
import { makeStation } from "./station-fixture";

const station = makeStation(); // Frederick, MD: 39.427863, -77.419265

beforeEach(() => {
  getDrivingDirections.mockReset();
});
afterEach(() => {
  clearGeolocationStub();
});

describe("StationDirections (P7-F18)", () => {
  it("shows the charger alone and offers 'Use my location' when location isn't allowed", async () => {
    const getCurrentPosition = stubGeolocation("prompt");
    render(<StationDirections station={station} units="imperial" />);
    expect(screen.getByTestId("map-stub")).toHaveAttribute("data-routes", "0");
    expect(screen.getByTestId("map-stub")).toHaveAttribute("data-center", "null");
    expect(screen.getByRole("button", { name: "Use my location" })).toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveTextContent(
      "Use your location to see the drive to this charger.",
    );
    // No silent read and no request without permission.
    await new Promise((r) => setTimeout(r, 0));
    expect(getCurrentPosition).not.toHaveBeenCalled();
    expect(getDrivingDirections).not.toHaveBeenCalled();
  });

  it("draws the drive from an already-allowed location", async () => {
    stubGeolocation("granted", { latitude: 39.414_321, longitude: -77.410_987 });
    getDrivingDirections.mockResolvedValue({
      route: { geometry: "_p~iF~ps|U_ulLnnqC", distanceKm: 2.4, durationS: 420 },
    });
    render(<StationDirections station={station} units="imperial" />);
    await waitFor(() => expect(screen.getByTestId("map-stub")).toHaveAttribute("data-routes", "1"));
    // Rounded before it leaves the browser (ADR 0013).
    expect(getDrivingDirections).toHaveBeenCalledWith({
      origin: { lat: 39.414, lon: -77.411 },
      destination: { lat: 39.427863, lon: -77.419265 },
    });
    await waitFor(() =>
      expect(screen.getByRole("status")).toHaveTextContent(
        "7 min · 1.5 mi drive from your location",
      ),
    );
    expect(screen.getByTestId("map-stub")).toHaveAttribute("data-tone", "live");
    expect(screen.queryByRole("button", { name: "Use my location" })).not.toBeInTheDocument();
  });

  it("says when there's no route or the directions service is down", async () => {
    stubGeolocation("granted");
    getDrivingDirections.mockResolvedValue({ route: null, reason: "no_route" });
    const { unmount } = render(<StationDirections station={station} units="imperial" />);
    expect(await screen.findByText("No driving route found from your location.")).toBeInTheDocument();
    unmount();

    getDrivingDirections.mockResolvedValue({ error: "unavailable" });
    render(<StationDirections station={station} units="metric" />);
    expect(
      await screen.findByText("Couldn't get directions right now. The map apps below still work."),
    ).toBeInTheDocument();
  });

  it("doesn't ask for a route when you're already there", async () => {
    stubGeolocation("granted", { latitude: 39.427_863, longitude: -77.419_265 });
    render(<StationDirections station={station} units="imperial" />);
    expect(await screen.findByText("You're at this charger.")).toBeInTheDocument();
    expect(getDrivingDirections).not.toHaveBeenCalled();
  });

  it("formats drive times", () => {
    expect(formatDriveTime(20)).toBe("1 min");
    expect(formatDriveTime(45 * 60)).toBe("45 min");
    expect(formatDriveTime(2 * 3600)).toBe("2 h");
    expect(formatDriveTime(8 * 3600 + 35 * 60)).toBe("8 h 35 min");
  });
});

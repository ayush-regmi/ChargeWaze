import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { OpenInMaps } from "@/components/trips/open-in-maps";
import { TripDetail } from "@/components/trips/trip-detail";
import {
  appleMapsLink,
  coord,
  googleMapsLinks,
  navTripFromPlan,
  type NavPoint,
  type NavTrip,
} from "@/lib/navigation-links";

import { feasiblePlan, infeasiblePlan, makeDetail } from "./trip-fixture";

const FREDERICK = { lat: 39.4143, lon: -77.4105 };
const TORONTO = { lat: 43.6532, lon: -79.3832 };

function stop(sequence: number, lat: number, lon: number) {
  return { sequence, station: { location: { lat, lon } } };
}

function params(url: string) {
  return new URL(url).searchParams;
}

function points(n: number): NavPoint[] {
  return Array.from({ length: n }, (_, i) => ({ lat: 40 + i / 10, lon: -77 + i / 10 }));
}

describe("navTripFromPlan", () => {
  it("orders stops by sequence and keeps only coordinates", () => {
    const trip = navTripFromPlan({ ...FREDERICK, label: "Frederick, MD" } as NavPoint, TORONTO, [
      stop(2, 42, -78),
      stop(1, 41, -77.5),
    ]);
    expect(trip).toEqual({
      origin: FREDERICK,
      destination: TORONTO,
      stops: [
        { lat: 41, lon: -77.5 },
        { lat: 42, lon: -78 },
      ],
    });
  });

  it("gives no trip when any point is missing, rather than dropping a charging stop", () => {
    expect(navTripFromPlan(null, TORONTO, [])).toBeNull();
    expect(navTripFromPlan(FREDERICK, undefined, [])).toBeNull();
    expect(
      navTripFromPlan(FREDERICK, TORONTO, [
        stop(1, 41, -77),
        { sequence: 2, station: { location: null } },
      ]),
    ).toBeNull();
    expect(navTripFromPlan(FREDERICK, { lat: 91, lon: 0 }, [])).toBeNull();
    expect(navTripFromPlan(FREDERICK, { lat: Number.NaN, lon: 0 }, [])).toBeNull();
  });
});

describe("googleMapsLinks", () => {
  it("is one driving link with every stop as a waypoint, in order", () => {
    const trip: NavTrip = {
      origin: FREDERICK,
      destination: TORONTO,
      stops: [
        { lat: 40.2732, lon: -76.8867 },
        { lat: 42.1, lon: -78.2 },
      ],
    };
    const links = googleMapsLinks(trip);
    expect(links).toHaveLength(1);
    expect(links[0]).toMatch(/^https:\/\/www\.google\.com\/maps\/dir\/\?api=1&/);
    const q = params(links[0]);
    expect(q.get("origin")).toBe("39.414300,-77.410500");
    expect(q.get("destination")).toBe("43.653200,-79.383200");
    expect(q.get("waypoints")).toBe("40.273200,-76.886700|42.100000,-78.200000");
    expect(q.get("travelmode")).toBe("driving");
    // Commas and pipes are percent-encoded, as Google's docs ask.
    expect(links[0]).toContain("waypoints=40.273200%2C-76.886700%7C42.100000");
  });

  it("leaves waypoints out when no charging is needed", () => {
    const q = params(googleMapsLinks({ origin: FREDERICK, destination: TORONTO, stops: [] })[0]);
    expect(q.has("waypoints")).toBe(false);
  });

  it("fits 9 stops in one link and splits longer trips into chained parts", () => {
    expect(googleMapsLinks({ origin: FREDERICK, destination: TORONTO, stops: points(9) })).toHaveLength(1);

    const stops = points(12);
    const links = googleMapsLinks({ origin: FREDERICK, destination: TORONTO, stops });
    expect(links).toHaveLength(2);
    const [first, second] = links.map(params);
    expect(first.get("origin")).toBe(coord(FREDERICK));
    expect(first.get("waypoints")!.split("|")).toEqual(stops.slice(0, 9).map(coord));
    expect(first.get("destination")).toBe(coord(stops[9]));
    expect(second.get("origin")).toBe(coord(stops[9]));
    expect(second.get("waypoints")!.split("|")).toEqual(stops.slice(10).map(coord));
    expect(second.get("destination")).toBe(coord(TORONTO));
  });
});

describe("appleMapsLink", () => {
  it("is one driving link with a repeated waypoint per stop, in order", () => {
    const stops = points(12);
    const url = appleMapsLink({ origin: FREDERICK, destination: TORONTO, stops });
    expect(url).toMatch(/^https:\/\/maps\.apple\.com\/directions\?/);
    const q = params(url);
    expect(q.get("source")).toBe(coord(FREDERICK));
    expect(q.get("destination")).toBe(coord(TORONTO));
    expect(q.getAll("waypoint")).toEqual(stops.map(coord));
    expect(q.get("mode")).toBe("driving");
  });
});

describe("OpenInMaps", () => {
  it("renders nothing without a complete trip", () => {
    const { container } = render(<OpenInMaps trip={null} />);
    expect(container).toBeEmptyDOMElement();
  });

  it("opens both apps in a new tab", () => {
    render(<OpenInMaps trip={{ origin: FREDERICK, destination: TORONTO, stops: points(2) }} />);
    const google = screen.getByRole("link", { name: "Open in Google Maps" });
    const apple = screen.getByRole("link", { name: "Open in Apple Maps" });
    for (const link of [google, apple]) {
      expect(link).toHaveAttribute("target", "_blank");
      expect(link).toHaveAttribute("rel", "noopener noreferrer");
    }
    expect(screen.getByTestId("open-in-maps")).toHaveTextContent(
      "with your 2 charging stops in order",
    );
  });

  it("labels the parts of a long trip and warns about phone browsers", () => {
    render(<OpenInMaps trip={{ origin: FREDERICK, destination: TORONTO, stops: points(12) }} />);
    expect(screen.getByRole("link", { name: "Google Maps, part 1 of 2" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Google Maps, part 2 of 2" })).toBeInTheDocument();
    expect(screen.getByTestId("open-in-maps")).toHaveTextContent("only the first 3 stops");
  });
});

describe("TripDetail maps links", () => {
  it("sends a saved feasible trip with its stop to both apps", () => {
    render(<TripDetail trip={makeDetail(feasiblePlan())} units="metric" />);
    const google = params(
      screen.getByRole("link", { name: "Open in Google Maps" }).getAttribute("href")!,
    );
    expect(google.get("origin")).toBe("39.414300,-77.410500");
    expect(google.get("waypoints")).toBe("40.273200,-76.886700");
    expect(google.get("destination")).toBe("43.653200,-79.383200");
    const apple = params(
      screen.getByRole("link", { name: "Open in Apple Maps" }).getAttribute("href")!,
    );
    expect(apple.getAll("waypoint")).toEqual(["40.273200,-76.886700"]);
  });

  it("offers no maps links for an infeasible trip", () => {
    render(<TripDetail trip={makeDetail(infeasiblePlan())} units="metric" />);
    expect(screen.queryByTestId("open-in-maps")).not.toBeInTheDocument();
  });
});

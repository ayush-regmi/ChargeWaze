import { render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { MOBILE_MAP_HEIGHT } from "@/components/map/map-pane";
import { StationCard } from "@/components/stations/station-card";
import { StationDetail } from "@/components/stations/station-detail";
import { TripDetail } from "@/components/trips/trip-detail";
import { splitStationName, stationNetworkLine } from "@/lib/station-name";

import { makeStation } from "./station-fixture";
import { feasiblePlan, makeDetail } from "./trip-fixture";

vi.mock("@/components/stations/favorite-actions", () => ({
  setStationFavorite: vi.fn().mockResolvedValue(undefined),
}));
vi.mock("@/components/map/lazy-map-view", () => ({
  LazyMapView: ({ className }: { className?: string }) => (
    <div data-testid="map-stub" className={className} />
  ),
}));
vi.mock("@/components/trips/actions", () => ({ deleteTrip: vi.fn() }));

const DC_SUPERCHARGER = "Washington, DC - M Street Northeast - Tesla Supercharger";

function row(label: string) {
  return screen.getByText(label, { selector: "dt" }).nextElementSibling as HTMLElement;
}

describe("stationNetworkLine (P7-F20)", () => {
  it("puts the place first and drops a network the title already names", () => {
    const parts = splitStationName(DC_SUPERCHARGER);
    expect(stationNetworkLine(parts, "Tesla Supercharger")).toBe("Washington, DC");
  });

  it("keeps a network the title doesn't name", () => {
    const parts = splitStationName("Washington, DC - Union Station Garage");
    expect(stationNetworkLine(parts, "ChargePoint")).toBe("Washington, DC · ChargePoint");
    expect(stationNetworkLine(splitStationName("POTOMAC EDISON DC1"), "ChargePoint")).toBe(
      "ChargePoint",
    );
  });

  it("says when the provider gave no network", () => {
    expect(stationNetworkLine(splitStationName("POTOMAC EDISON DC1"), null)).toBe(
      "Network not reported",
    );
    expect(stationNetworkLine(splitStationName(DC_SUPERCHARGER), null)).toBe(
      "Washington, DC · Network not reported",
    );
  });
});

describe("charger names on the Chargers page (P7-F20)", () => {
  it("leads the card with the charger and site, the place below", () => {
    render(
      <StationCard
        station={makeStation({ name: DC_SUPERCHARGER, network: "Tesla" })}
        href="/charging/x"
      />,
    );
    // The article keeps the provider's full name for assistive tech and tests.
    const card = screen.getByRole("article", { name: DC_SUPERCHARGER });
    expect(within(card).getByRole("heading", { level: 3 })).toHaveTextContent(
      "Tesla Supercharger · M Street Northeast",
    );
    expect(within(card).getByRole("link")).toHaveAccessibleName(
      "Tesla Supercharger · M Street Northeast",
    );
    expect(within(card).getByText("Washington, DC")).toBeInTheDocument();
    expect(card).not.toHaveTextContent("Washington, DC - M Street");
  });

  it("leaves names that don't follow the pattern as they are", () => {
    render(<StationCard station={makeStation()} href="/charging/x" />);
    const card = screen.getByRole("article");
    expect(within(card).getByRole("link")).toHaveAccessibleName("POTOMAC EDISON MAX KEHNE DC1");
    expect(card).toHaveTextContent("ChargePoint");
  });

  it("uses the short name in the station heading and keeps the full one in the details", () => {
    render(<StationDetail station={makeStation({ name: DC_SUPERCHARGER, network: "Tesla" })} />);
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(
      "Tesla Supercharger · M Street Northeast",
    );
    expect(screen.getByText("Washington, DC")).toBeInTheDocument();
    expect(row("Listed as")).toHaveTextContent(DC_SUPERCHARGER);
  });

  it("has no 'Listed as' row when the heading is already the full name", () => {
    render(<StationDetail station={makeStation()} />);
    expect(screen.queryByText("Listed as", { selector: "dt" })).not.toBeInTheDocument();
  });
});

describe("trip detail map (P7-F20)", () => {
  it("is as tall on phones as every other map", () => {
    render(<TripDetail trip={makeDetail(feasiblePlan())} units="metric" />);
    const wrapper = screen.getByTestId("trip-map");
    for (const c of MOBILE_MAP_HEIGHT.split(" ")) expect(wrapper).toHaveClass(c);
    expect(wrapper).toHaveClass("lg:h-96");
    expect(screen.getByTestId("map-stub")).toHaveClass("h-full");
  });
});

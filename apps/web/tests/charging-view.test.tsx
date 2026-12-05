import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  parseChargingView,
  stationPageLinks,
  withView,
  type FavoriteStation,
} from "@/app/(app)/charging/_components/charging-tab";
import {
  DEFAULT_CHARGING_FILTERS,
  parseChargingFilters,
} from "@/app/(app)/charging/_components/charging-filters";
import { ChargingView } from "@/app/(app)/charging/_components/charging-view";
import type { MapViewProps } from "@/components/map/types";
import { EMPTY_FILTERS, type ChargingFilters } from "@/lib/stations";

import { clearGeolocationStub, stubGeolocation } from "./geolocation-stub";
import { makeStation } from "./station-fixture";

const router = { push: vi.fn(), replace: vi.fn(), refresh: vi.fn() };
vi.mock("next/navigation", () => ({ useRouter: () => router }));

const mapProps = vi.fn();
vi.mock("@/components/map/lazy-map-view", () => ({
  LazyMapView: (props: MapViewProps) => {
    mapProps(props);
    return <div data-testid="map-stub" />;
  },
}));
vi.mock("@/components/stations/favorite-actions", () => ({
  setStationFavorite: vi.fn().mockResolvedValue(undefined),
}));
vi.mock("@/components/places/actions", () => ({
  suggestPlaces: vi.fn(),
  retrievePlace: vi.fn(),
}));

const FREDERICK = { lat: 39.4143, lon: -77.4105, label: "Frederick, MD" };
const vehicle = { id: "veh-1", title: "2026 Toyota bZ", connectors: ["NACS" as const] };

function renderView(props: Partial<Parameters<typeof ChargingView>[0]> = {}) {
  return render(
    <ChargingView
      filters={{ ...DEFAULT_CHARGING_FILTERS, location: FREDERICK }}
      units="imperial"
      vehicle={vehicle}
      result={{ items: [], more: false, unknownPowerCount: 0 }}
      error={null}
      networkOptions={[]}
      {...props}
    />,
  );
}

/** The filters the last navigation asked for, parsed back from its URL. */
function lastNavigatedFilters(): ChargingFilters {
  const calls = [...router.replace.mock.calls, ...router.push.mock.calls];
  const url = String(calls.at(-1)?.[0]);
  return parseChargingFilters(new URL(url, "http://x").searchParams);
}

beforeEach(() => {
  vi.clearAllMocks();
  Element.prototype.scrollIntoView = vi.fn();
});

describe("ChargingView", () => {
  it("shows the map before there is a place, and asks for one", () => {
    renderView({ filters: EMPTY_FILTERS, result: null });
    expect(screen.getByText(/Search for a place or use your location/)).toBeInTheDocument();
    expect(screen.getByTestId("map-stub")).toBeInTheDocument();
    expect(mapProps).toHaveBeenLastCalledWith(expect.objectContaining({ center: null }));
  });

  describe("auto-locate (ADR 0013)", () => {
    afterEach(clearGeolocationStub);

    it("uses the location already allowed when there is no place, rounded, without a Back step", async () => {
      stubGeolocation("granted");
      renderView({ filters: EMPTY_FILTERS, result: null });
      await waitFor(() => expect(router.replace).toHaveBeenCalledTimes(1));
      expect(router.push).not.toHaveBeenCalled();
      expect(lastNavigatedFilters().location).toEqual({
        lat: 39.414,
        lon: -77.411,
        label: "My location",
      });
    });

    it("drops a late automatic read once the user picked a place (Codex review)", async () => {
      // The automatic read is still pending when the user picks a place; the
      // server's `filters` still say "no place" until that navigation lands.
      const getCurrentPosition = stubGeolocation("granted");
      let lateRead: PositionCallback | undefined;
      getCurrentPosition.mockImplementationOnce((ok: PositionCallback) => {
        lateRead = ok;
      });
      renderView({ filters: EMPTY_FILTERS, result: null });
      await waitFor(() => expect(lateRead).toBeDefined());

      // The user's own pick ("Use my location" here, a different position).
      getCurrentPosition.mockImplementationOnce((ok: PositionCallback) =>
        ok({ coords: { latitude: 40.1, longitude: -76.9 } } as GeolocationPosition),
      );
      fireEvent.click(screen.getByRole("button", { name: "Use my location" }));
      expect(router.push).toHaveBeenCalledTimes(1);

      act(() => lateRead!({ coords: { latitude: 39.4, longitude: -77.4 } } as GeolocationPosition));
      expect(router.replace).not.toHaveBeenCalled();
      expect(lastNavigatedFilters().location).toMatchObject({ lat: 40.1, lon: -76.9 });
    });

    it("never replaces a place the user chose", async () => {
      const getCurrentPosition = stubGeolocation("granted");
      renderView();
      await act(() => new Promise((r) => setTimeout(r, 0)));
      expect(getCurrentPosition).not.toHaveBeenCalled();
      expect(router.replace).not.toHaveBeenCalled();
    });

    it("doesn't prompt for permission on load", async () => {
      const getCurrentPosition = stubGeolocation("prompt");
      renderView({ filters: EMPTY_FILTERS, result: null });
      await act(() => new Promise((r) => setTimeout(r, 0)));
      expect(getCurrentPosition).not.toHaveBeenCalled();
      expect(router.replace).not.toHaveBeenCalled();
    });

    it("doesn't run on the Favorites tab", async () => {
      const getCurrentPosition = stubGeolocation("granted");
      renderView({ filters: EMPTY_FILTERS, result: null, view: "favorites", favorites: [] });
      await act(() => new Promise((r) => setTimeout(r, 0)));
      expect(getCurrentPosition).not.toHaveBeenCalled();
    });
  });

  it("tells each card which of its connectors match the search (P7-F18)", () => {
    const station = makeStation({
      id: "s",
      name: "Mixed",
      connectors: [
        { type: "NACS", count: 4, power_kw: 250 },
        { type: "CHAdeMO", count: 1, power_kw: 50 },
      ],
      max_power_kw: 250,
    });
    renderView({ result: { items: [station], more: false, unknownPowerCount: 0 } });
    // Default search: the car's NACS, DC fast, 150 kW or more.
    expect(screen.getByTestId("station-match")).toHaveTextContent(
      "Matches your filters · 4 NACS (Tesla) ports, up to 250 kW",
    );
    expect(screen.getByRole("list", { name: "Other connectors" })).toHaveTextContent("CHAdeMO");
  });

  it("draws the browser's own location green and a searched place in the text colour", () => {
    renderView({ filters: { ...DEFAULT_CHARGING_FILTERS, location: { ...FREDERICK, label: "My location" } } });
    expect(mapProps).toHaveBeenLastCalledWith(expect.objectContaining({ centerTone: "live" }));
    renderView();
    expect(mapProps).toHaveBeenLastCalledWith(expect.objectContaining({ centerTone: "default" }));
  });

  it("lists stations nearest first with distance in the user's units", () => {
    const near = makeStation({ id: "near", name: "Near", location: { lat: 39.415, lon: -77.41 } });
    const far = makeStation({ id: "far", name: "Far", location: { lat: 39.6, lon: -77.41 } });
    renderView({ result: { items: [far, near], more: false, unknownPowerCount: 1 } });

    const list = screen.getByRole("region", { name: "Chargers" });
    const cards = within(list).getAllByRole("article");
    expect(cards.map((c) => c.getAttribute("aria-label"))).toEqual(["Near", "Far"]);
    expect(cards[1]).toHaveTextContent(/1\d mi/);
    expect(list).toHaveTextContent("2 chargers near Frederick, MD · 1 with unknown power");
    // Detail links keep the search, so Back returns to it.
    expect(within(cards[0]).getByRole("link")).toHaveAttribute(
      "href",
      "/charging/near?lat=39.4143&lon=-77.4105&place=Frederick%2C+MD",
    );
    expect(mapProps).toHaveBeenLastCalledWith(
      expect.objectContaining({
        center: FREDERICK,
        stations: [
          expect.objectContaining({ id: "near" }),
          expect.objectContaining({ id: "far" }),
        ],
      }),
    );
  });

  it("selecting on the map highlights the card", () => {
    renderView({ result: { items: [makeStation({ id: "s1", name: "S1" })], more: false, unknownPowerCount: 0 } });
    const { onSelect } = mapProps.mock.lastCall![0] as MapViewProps;
    act(() => onSelect?.("s1"));
    expect(screen.getByRole("article", { name: "S1" })).toHaveAttribute("aria-current", "true");
  });

  it("puts filter changes in the URL, defaulting to the vehicle's connectors", () => {
    renderView();
    expect(screen.getByRole("button", { name: "NACS (Tesla)", pressed: true })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "CCS1" }));
    expect(router.replace).toHaveBeenCalledTimes(1);
    expect(lastNavigatedFilters()).toEqual({
      ...DEFAULT_CHARGING_FILTERS,
      location: FREDERICK,
      connectors: ["CCS1", "NACS"],
    });

    fireEvent.change(screen.getByLabelText("Charging level"), { target: { value: "level2" } });
    expect(lastNavigatedFilters()).toMatchObject({ level: "level2", location: FREDERICK });
  });

  it("keeps an earlier edit whose navigation hasn't finished (review fix)", () => {
    // The mocked router never navigates, so the `filters` prop stays stale,
    // as it does in the app while the server navigation is in flight.
    renderView();
    fireEvent.click(screen.getByRole("button", { name: "CCS1" }));
    fireEvent.change(screen.getByLabelText("Charging level"), { target: { value: "level2" } });

    expect(router.replace).toHaveBeenCalledTimes(2);
    const second = parseChargingFilters(
      new URL(String(router.replace.mock.calls[1][0]), "http://x").searchParams,
    );
    expect(second).toEqual({
      ...DEFAULT_CHARGING_FILTERS,
      location: FREDERICK,
      connectors: ["CCS1", "NACS"],
      level: "level2",
    });
    // The controls and the detail links show the merged state too.
    expect(screen.getByRole("button", { name: "CCS1", pressed: true })).toBeInTheDocument();
    expect(screen.getByLabelText("Charging level")).toHaveValue("level2");
  });

  it("keeps pending filter edits when the location changes", () => {
    renderView();
    fireEvent.change(screen.getByLabelText("Minimum power"), { target: { value: "50" } });
    // "Use my location" goes through the browser's geolocation API.
    const getCurrentPosition = vi.fn((ok: PositionCallback) =>
      ok({ coords: { latitude: 40.1, longitude: -76.9 } } as GeolocationPosition),
    );
    Object.defineProperty(navigator, "geolocation", {
      configurable: true,
      value: { getCurrentPosition },
    });
    fireEvent.click(screen.getByRole("button", { name: "Use my location" }));
    expect(router.push).toHaveBeenCalledTimes(1);
    expect(lastNavigatedFilters()).toMatchObject({
      minPowerKw: 50,
      location: { lat: 40.1, lon: -76.9, label: "My location" },
    });
  });

  it("resyncs to the URL on back/forward but skips its own intermediate navigations", () => {
    const { rerender } = renderView();
    const view = (filters: ChargingFilters) => (
      <ChargingView
        filters={filters}
        units="imperial"
        vehicle={vehicle}
        result={{ items: [], more: false, unknownPowerCount: 0 }}
        error={null}
        networkOptions={[]}
      />
    );
    const base = { ...DEFAULT_CHARGING_FILTERS, location: FREDERICK };
    fireEvent.click(screen.getByRole("button", { name: "CCS1" }));
    fireEvent.change(screen.getByLabelText("Charging level"), { target: { value: "level2" } });

    // The first navigation lands while the second is still pending: keep the second.
    rerender(view({ ...base, connectors: ["CCS1", "NACS"] }));
    expect(screen.getByLabelText("Charging level")).toHaveValue("level2");

    // The second lands.
    rerender(view({ ...base, connectors: ["CCS1", "NACS"], level: "level2" }));
    expect(screen.getByLabelText("Charging level")).toHaveValue("level2");

    // Back/forward to an unrelated URL wins over local state.
    rerender(view({ ...base, level: null }));
    expect(screen.getByLabelText("Charging level")).toHaveValue("");
    expect(screen.getByRole("button", { name: "CCS1", pressed: false })).toBeInTheDocument();
  });

  it("hints to connect a vehicle when there is none", () => {
    renderView({ vehicle: null });
    expect(screen.getByRole("link", { name: "Connect a vehicle" })).toHaveAttribute("href", "/garage");
  });

  it("hints to add connectors when the vehicle has none set", () => {
    renderView({ vehicle: { ...vehicle, connectors: [] } });
    expect(screen.getByRole("link", { name: "Add them in the Garage" })).toHaveAttribute(
      "href",
      "/garage/veh-1",
    );
  });

  it("shows the provider error with a retry (E6)", () => {
    renderView({ result: null, error: "STATIONS_UNREACHABLE" });
    expect(screen.getByRole("alert")).toHaveTextContent("isn't responding");
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(router.refresh).toHaveBeenCalled();
  });

  it("shows the empty state and the truncation note", () => {
    renderView({ result: { items: [], more: false, unknownPowerCount: 0 } });
    expect(screen.getByText(/No chargers match these filters/)).toBeInTheDocument();
  });

  it("offers to drop the level and power defaults when nothing matches", () => {
    renderView({ result: { items: [], more: false, unknownPowerCount: 0 } });
    fireEvent.click(screen.getByRole("button", { name: "Show all levels and power" }));
    expect(lastNavigatedFilters()).toEqual({
      ...DEFAULT_CHARGING_FILTERS,
      location: FREDERICK,
      level: null,
      minPowerKw: null,
    });
    const url = String(router.replace.mock.lastCall?.[0]);
    expect(url).toContain("level=any");
    expect(url).toContain("min_kw=any");
  });

  it("has no such button once level and power are already open", () => {
    renderView({
      filters: { ...EMPTY_FILTERS, location: FREDERICK },
      result: { items: [], more: false, unknownPowerCount: 0 },
    });
    expect(screen.getByText(/No chargers match these filters/)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Show all levels and power" })).toBeNull();
  });

  it("shows the default filters: DC fast, 150 kW or more, 10 mi", () => {
    renderView();
    expect(screen.getByLabelText("Charging level")).toHaveValue("dc_fast");
    expect(screen.getByLabelText("Minimum power")).toHaveValue("150");
    expect(screen.getByLabelText("Radius")).toHaveDisplayValue("10 mi");
    expect(screen.getByLabelText("Network")).toHaveValue("");
  });

  it("keeps the default radius out of the URL and writes another one", () => {
    renderView();
    fireEvent.change(screen.getByLabelText("Radius"), { target: { value: "40.23" } });
    expect(String(router.replace.mock.lastCall?.[0])).toContain("radius=40.23");
    fireEvent.change(screen.getByLabelText("Radius"), { target: { value: "16.09" } });
    expect(String(router.replace.mock.lastCall?.[0])).not.toContain("radius=");
    expect(screen.getByLabelText("Radius")).toHaveDisplayValue("10 mi");
  });

  it("lays the list and the map out in the shared map pane", () => {
    renderView();
    const pane = screen.getByTestId("map-pane");
    expect(within(pane).getByTestId("map-stub")).toBeInTheDocument();
    expect(within(pane).getByRole("region", { name: "Chargers" })).toBeInTheDocument();
    expect(within(pane).getByRole("form", { name: "Station filters" })).toBeInTheDocument();
  });

  it("says when only the nearest stations are shown", () => {
    renderView({ result: { items: [makeStation()], more: true, unknownPowerCount: 0 } });
    expect(screen.getByText(/Showing the nearest 1/)).toBeInTheDocument();
  });

  it("stars the nearby stations that are favorites", () => {
    const fav = makeStation({ id: "fav", name: "Fav" });
    const other = makeStation({ id: "other", name: "Other" });
    renderView({
      result: { items: [fav, other], more: false, unknownPowerCount: 0 },
      favorites: [favorite(fav)],
    });
    expect(screen.getByRole("button", { name: "Remove Fav from favorites" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Add Other to favorites" })).toBeInTheDocument();
  });

  it("shows no stars when the favorites couldn't be loaded", () => {
    renderView({
      result: { items: [makeStation()], more: false, unknownPowerCount: 0 },
      favorites: null,
    });
    expect(screen.queryByRole("button", { name: /favorites/ })).not.toBeInTheDocument();
  });
});

function favorite(station = makeStation(), favorited_at = "2026-11-19T12:00:00Z"): FavoriteStation {
  return { ...station, favorited_at };
}

describe("ChargingView Favorites tab", () => {
  it("links both tabs and keeps the filters", () => {
    renderView();
    const tabs = screen.getByRole("navigation", { name: "Chargers views" });
    const nearby = within(tabs).getByRole("link", { name: "Nearby" });
    const favs = within(tabs).getByRole("link", { name: "Favorites" });
    expect(nearby).toHaveAttribute("aria-current", "page");
    expect(favs).not.toHaveAttribute("aria-current");
    expect(favs.getAttribute("href")).toMatch(/^\/charging\?lat=.*&view=favorites$/);
    expect(parseChargingFilters(new URL(favs.getAttribute("href")!, "http://x").searchParams).location)
      .toMatchObject({ label: "Frederick, MD" });
  });

  it("lists favorites newest first without a place, with no search or filters", () => {
    renderView({
      view: "favorites",
      filters: EMPTY_FILTERS,
      result: null,
      favorites: [
        favorite(makeStation({ id: "b", name: "Newer" })),
        favorite(makeStation({ id: "a", name: "Older" })),
      ],
    });
    expect(
      within(screen.getByRole("navigation", { name: "Chargers views" })).getByRole("link", {
        name: "Favorites",
      }),
    ).toHaveAttribute("aria-current", "page");
    expect(screen.queryByRole("combobox", { name: "Search near" })).not.toBeInTheDocument();
    const list = screen.getByRole("region", { name: "Favorite chargers" });
    expect(within(list).getAllByRole("article").map((a) => a.getAttribute("aria-label"))).toEqual([
      "Newer",
      "Older",
    ]);
    expect(within(list).getByRole("status")).toHaveTextContent("2 favorite chargers");
    expect(within(list).getAllByRole("button", { name: /Remove .* from favorites/ })).toHaveLength(2);
    expect(mapProps).toHaveBeenLastCalledWith(
      expect.objectContaining({ stations: expect.arrayContaining([expect.objectContaining({ id: "a" })]) }),
    );
  });

  it("sorts favorites by distance when a place is set", () => {
    renderView({
      view: "favorites",
      favorites: [
        favorite(makeStation({ id: "far", name: "Far", location: { lat: 39.6, lon: -77.41 } })),
        favorite(makeStation({ id: "near", name: "Near", location: { lat: 39.415, lon: -77.41 } })),
      ],
    });
    const list = screen.getByRole("region", { name: "Favorite chargers" });
    const cards = within(list).getAllByRole("article");
    expect(cards.map((a) => a.getAttribute("aria-label"))).toEqual(["Near", "Far"]);
    expect(cards[0]).toHaveTextContent(/mi/);
  });

  it("refreshes after unstarring so the station drops out", async () => {
    renderView({ view: "favorites", favorites: [favorite(makeStation({ name: "Fav" }))] });
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Remove Fav from favorites" }));
    });
    expect(router.refresh).toHaveBeenCalled();
  });

  it("links each favorite's page with the tab, so Back returns here", () => {
    renderView({ view: "favorites", favorites: [favorite(makeStation({ id: "s1", name: "Fav" }))] });
    const link = screen.getByRole("link", { name: "Fav" });
    expect(link.getAttribute("href")).toMatch(/^\/charging\/s1\?lat=.*&view=favorites$/);
  });

  it("links Nearby station pages without the tab", () => {
    renderView({ result: { items: [makeStation({ id: "s1", name: "Near" })], more: false, unknownPowerCount: 0 } });
    expect(screen.getByRole("link", { name: "Near" }).getAttribute("href")).not.toMatch(/view=/);
  });

  it("lays the favorites and their map out in the shared map pane", () => {
    renderView({ view: "favorites", favorites: [favorite(makeStation({ name: "Fav" }))] });
    const pane = screen.getByTestId("map-pane");
    expect(within(pane).getByTestId("map-stub")).toBeInTheDocument();
    expect(within(pane).getByRole("region", { name: "Favorite chargers" })).toBeInTheDocument();
  });

  it("has an empty state", () => {
    renderView({ view: "favorites", favorites: [] });
    expect(screen.getByText(/No favorite chargers yet/)).toBeInTheDocument();
    expect(screen.queryByTestId("map-stub")).not.toBeInTheDocument();
  });

  it("says when the favorites couldn't be loaded", () => {
    renderView({ view: "favorites", favorites: null });
    expect(screen.getByRole("alert")).toHaveTextContent("Couldn't load your favorite chargers");
  });
});

describe("Charging view URL helpers", () => {
  it("parses only `view=favorites` as the Favorites tab", () => {
    expect(parseChargingView({ view: "favorites" })).toBe("favorites");
    expect(parseChargingView({ view: "nope" })).toBe("nearby");
    expect(parseChargingView({ view: ["favorites", "x"] })).toBe("nearby");
    expect(parseChargingView({})).toBe("nearby");
  });

  it("writes the tab only when it isn't the default", () => {
    expect(withView("/charging", "nearby")).toBe("/charging");
    expect(withView("/charging", "favorites")).toBe("/charging?view=favorites");
    expect(withView("/charging?lat=1", "favorites")).toBe("/charging?lat=1&view=favorites");
  });
});

describe("stationPageLinks", () => {
  it("returns to the Favorites tab with the same filters", () => {
    const { back, self } = stationPageLinks("s1", {
      lat: "39.4143",
      lon: "-77.4105",
      place: "Frederick",
      view: "favorites",
    });
    expect(back).toMatch(/^\/charging\?lat=39\.4143&lon=-77\.4105&place=Frederick.*&view=favorites$/);
    expect(self).toMatch(/^\/charging\/s1\?lat=39\.4143.*&view=favorites$/);
  });

  it("returns to Nearby by default and drops anything unknown", () => {
    expect(stationPageLinks("s1", {})).toEqual({ back: "/charging", self: "/charging/s1" });
    const { back } = stationPageLinks("s1", { view: "https://evil.test", next: "//evil.test" });
    expect(back).toBe("/charging");
  });

  it("keeps explicit filters and leaves the defaults implicit", () => {
    const { back } = stationPageLinks("s1", {
      lat: "39.4143",
      lon: "-77.4105",
      level: "any",
      min_kw: "50",
      radius: "40.23",
    });
    expect(back).toBe("/charging?lat=39.4143&lon=-77.4105&level=any&min_kw=50&radius=40.23");
    expect(stationPageLinks("s1", { level: "dc_fast", min_kw: "150" }).back).toBe("/charging");
  });

  it("keeps the tab without filters", () => {
    expect(stationPageLinks("s1", { view: "favorites" })).toEqual({
      back: "/charging?view=favorites",
      self: "/charging/s1?view=favorites",
    });
  });
});

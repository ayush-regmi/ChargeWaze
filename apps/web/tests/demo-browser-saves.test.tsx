import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { PlanResult } from "@/app/(app)/trips/_components/plan-result";
import { BrowserSavedTrips, BrowserTripView } from "@/components/trips/browser-saved-trips";
import {
  BROWSER_TRIPS_KEY,
  deleteBrowserTrip,
  getBrowserTrip,
  listBrowserTrips,
  MAX_BROWSER_TRIPS,
  parseBrowserTrips,
  saveBrowserTrip,
  toTripDetail,
  toTripListItem,
} from "@/lib/demo-saved-trips";
import type { PlanResponse } from "@/lib/plan-format";

import { feasiblePlan, TRIP_ID } from "./trip-fixture";

const planActions = vi.hoisted(() => ({ planTrip: vi.fn(), saveTrip: vi.fn() }));
vi.mock("@/app/(app)/trips/_components/plan-actions", () => planActions);
vi.mock("@/components/trips/actions", () => ({ deleteTrip: vi.fn() }));
vi.mock("@/components/map/lazy-map-view", () => ({
  LazyMapView: () => <div data-testid="map-stub" />,
}));
const router = vi.hoisted(() => ({ push: vi.fn(), refresh: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => router }));
const demo = vi.hoisted(() => ({ value: true as boolean | null }));
vi.mock("@/lib/use-demo-account", () => ({ useIsDemoAccount: () => demo.value }));

function plan(id = TRIP_ID, overrides: Record<string, unknown> = {}): PlanResponse {
  return { ...feasiblePlan(), trip_id: id, ...overrides } as unknown as PlanResponse;
}

function uuid(n: number): string {
  return `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
}

beforeEach(() => {
  window.localStorage.clear();
  demo.value = true;
  planActions.saveTrip.mockReset();
  router.push.mockReset();
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("browser trip store", () => {
  it("saves the whole plan and reads it back", () => {
    const saved = saveBrowserTrip(plan(), new Date("2026-12-02T18:00:00Z"));
    expect(saved).toEqual({ id: TRIP_ID, savedAt: "2026-12-02T18:00:00.000Z", plan: plan() });
    expect(getBrowserTrip(TRIP_ID)).toEqual(saved);
    expect(JSON.parse(window.localStorage.getItem(BROWSER_TRIPS_KEY)!)).toHaveLength(1);
  });

  it("lists newest first, re-saving moves a trip up instead of duplicating it", () => {
    saveBrowserTrip(plan(uuid(1)), new Date("2026-12-01T10:00:00Z"));
    saveBrowserTrip(plan(uuid(2)), new Date("2026-12-01T11:00:00Z"));
    saveBrowserTrip(plan(uuid(1)), new Date("2026-12-01T12:00:00Z"));
    expect(listBrowserTrips().map((t) => t.id)).toEqual([uuid(1), uuid(2)]);
  });

  it(`keeps at most ${MAX_BROWSER_TRIPS} trips, dropping the oldest`, () => {
    for (let i = 1; i <= MAX_BROWSER_TRIPS + 2; i++) {
      saveBrowserTrip(plan(uuid(i)), new Date(Date.UTC(2026, 11, 1, 0, i)));
    }
    const ids = listBrowserTrips().map((t) => t.id);
    expect(ids).toHaveLength(MAX_BROWSER_TRIPS);
    expect(ids[0]).toBe(uuid(MAX_BROWSER_TRIPS + 2));
    expect(ids).not.toContain(uuid(1));
    expect(ids).not.toContain(uuid(2));
  });

  it("deletes one trip", () => {
    saveBrowserTrip(plan(uuid(1)));
    saveBrowserTrip(plan(uuid(2)));
    deleteBrowserTrip(uuid(1));
    expect(listBrowserTrips().map((t) => t.id)).toEqual([uuid(2)]);
  });

  it("ignores corrupted or tampered data instead of showing it", () => {
    expect(parseBrowserTrips("not json")).toEqual([]);
    expect(parseBrowserTrips('{"id":1}')).toEqual([]);
    const good = { id: uuid(1), savedAt: "2026-12-01T10:00:00Z", plan: plan(uuid(1)) };
    const bad = [
      { ...good, id: "../../etc" },
      { ...good, id: uuid(2) }, // plan.trip_id doesn't match
      { ...good, savedAt: "yesterday" },
      { ...good, plan: { ...plan(uuid(1)), status: "maybe" } },
      { ...good, plan: null },
      { ...good, plan: { ...plan(uuid(1)), origin: null } },
      { ...good, plan: { ...plan(uuid(1)), destination: undefined } },
      { ...good, plan: { ...plan(uuid(1)), origin: { lat: "x", lon: 0, label: null } } },
      { ...good, plan: { ...plan(uuid(1)), destination: { lat: 0, lon: 0, label: 7 } } },
      { ...good, plan: { ...plan(uuid(1)), stops: [null] } },
      { ...good, plan: { ...plan(uuid(1)), stops: [{ sequence: 1 }] } },
    ];
    expect(parseBrowserTrips(JSON.stringify([...bad, good])).map((t) => t.id)).toEqual([uuid(1)]);
  });

  it("still renders the list and trip page when one stored entry is malformed", () => {
    const good = { id: uuid(1), savedAt: "2026-12-01T10:00:00Z", plan: plan(uuid(1)) };
    const broken = { id: uuid(2), savedAt: "2026-12-01T11:00:00Z", plan: { ...plan(uuid(2)), origin: null } };
    window.localStorage.setItem(BROWSER_TRIPS_KEY, JSON.stringify([broken, good]));
    render(<BrowserSavedTrips units="metric" />);
    expect(screen.getAllByRole("link", { name: /Frederick, MD → Toronto, ON/ })).toHaveLength(1);
    render(<BrowserTripView id={uuid(2)} units="metric" />);
    expect(screen.getByRole("alert")).toHaveTextContent("This trip isn't saved in this browser.");
  });

  it("returns null when the browser won't store it", () => {
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("QuotaExceededError");
    });
    expect(saveBrowserTrip(plan())).toBeNull();
  });

  it("builds the list row and trip detail the API would return", () => {
    const trip = saveBrowserTrip(plan(), new Date("2026-12-02T18:00:00Z"))!;
    expect(toTripListItem(trip)).toEqual(
      expect.objectContaining({
        id: TRIP_ID,
        origin_label: "Frederick, MD",
        destination_label: "Toronto, ON",
        plan_status: "feasible",
        stop_count: 1,
        distance_km: 748.1,
        saved_at: "2026-12-02T18:00:00.000Z",
      }),
    );
    expect(toTripDetail(trip)).toEqual(
      expect.objectContaining({ id: TRIP_ID, status: "planned", observation: null }),
    );
  });
});

describe("Save trip", () => {
  it("saves the demo account's trip in this browser, never through the API", () => {
    render(<PlanResult plan={plan()} units="metric" />);
    expect(screen.getByText("Demo trips are saved only in this browser, not on our servers.")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Save trip" }));

    expect(screen.getByRole("status")).toHaveTextContent("Saved in this browser.");
    expect(screen.getByRole("link", { name: "View trip" })).toHaveAttribute(
      "href",
      `/trips/local/${TRIP_ID}`,
    );
    expect(getBrowserTrip(TRIP_ID)?.plan).toEqual(plan());
    expect(planActions.saveTrip).not.toHaveBeenCalled();
  });

  it("still saves a real account's trip through the API", async () => {
    demo.value = false;
    planActions.saveTrip.mockResolvedValue({ ok: true });
    render(<PlanResult plan={plan()} units="metric" />);
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Save trip" }));
    });
    expect(planActions.saveTrip).toHaveBeenCalledWith(TRIP_ID);
    expect(listBrowserTrips()).toEqual([]);
  });

  it("waits for the account check before saving anywhere", () => {
    demo.value = null;
    render(<PlanResult plan={plan()} units="metric" />);
    expect(screen.getByRole("button", { name: "Save trip" })).toBeDisabled();
  });

  it("says so when the browser won't store the trip", () => {
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("blocked");
    });
    render(<PlanResult plan={plan()} units="metric" />);
    fireEvent.click(screen.getByRole("button", { name: "Save trip" }));
    expect(screen.getByRole("alert")).toHaveTextContent("This browser won't store the trip");
  });
});

describe("Saved in this browser", () => {
  it("lists the demo account's browser saves, linking to their local page", () => {
    saveBrowserTrip(plan());
    render(<BrowserSavedTrips units="metric" />);
    expect(screen.getByRole("heading", { name: "Saved in this browser" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Frederick, MD → Toronto, ON/ })).toHaveAttribute(
      "href",
      `/trips/local/${TRIP_ID}`,
    );
  });

  it("shows nothing for a real account or with no saves", () => {
    const { container, rerender } = render(<BrowserSavedTrips units="metric" />);
    expect(container).toBeEmptyDOMElement();
    saveBrowserTrip(plan());
    demo.value = false;
    rerender(<BrowserSavedTrips units="metric" />);
    expect(container).toBeEmptyDOMElement();
  });

  it("shows a saved trip and deletes it from this browser only", () => {
    saveBrowserTrip(plan());
    render(<BrowserTripView id={TRIP_ID} units="metric" />);
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(
      "Frederick, MD → Toronto, ON",
    );
    expect(screen.getByRole("link", { name: "Open in Google Maps" })).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Delete" }));
    expect(screen.getByRole("alertdialog")).toHaveTextContent("removed from this browser");
    fireEvent.click(screen.getAllByRole("button", { name: "Delete" }).at(-1)!);
    expect(listBrowserTrips()).toEqual([]);
    expect(router.push).toHaveBeenCalledWith("/trips/saved");
  });

  it("explains when the trip isn't in this browser", () => {
    render(<BrowserTripView id={TRIP_ID} units="metric" />);
    expect(screen.getByRole("alert")).toHaveTextContent("This trip isn't saved in this browser.");
  });
});

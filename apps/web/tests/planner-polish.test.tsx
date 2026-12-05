import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { PlanSocPrompt } from "@/app/(app)/trips/_components/plan-soc-prompt";
import { QualityBadge, ReviewStatusBadge } from "@/components/trips/observation-quality-badge";
import { OpenInMaps } from "@/components/trips/open-in-maps";
import { TripDetail } from "@/components/trips/trip-detail";
import { TripList } from "@/components/trips/trip-list";

import { feasiblePlan, makeDetail, makeListItem } from "./trip-fixture";

vi.mock("@/components/map/lazy-map-view", () => ({
  LazyMapView: () => <div data-testid="map-stub" />,
}));
vi.mock("@/components/trips/actions", () => ({ deleteTrip: vi.fn() }));

/**
 * Phase 7 planner polish (phase7_plan P7-F3, ADR 0014): purple for saved
 * trips, readable text on orange, and the maps links' details behind a toggle.
 */

const FREDERICK = { lat: 39.4143, lon: -77.4105 };
const TORONTO = { lat: 43.6532, lon: -79.3832 };

describe("OpenInMaps", () => {
  it("keeps the details closed until the user opens them", () => {
    render(
      <OpenInMaps trip={{ origin: FREDERICK, destination: TORONTO, stops: [FREDERICK] }} />,
    );
    const details = screen.getByTestId("open-in-maps-details") as HTMLDetailsElement;
    expect(details.tagName).toBe("DETAILS");
    expect(details.open).toBe(false);
    expect(details).toHaveTextContent("with your 1 charging stop in order");

    fireEvent.click(within(details).getByText("How these links work"));
    expect(details.open).toBe(true);
  });

  it("uses brand-themed outline buttons named by app, without the apps' logos", () => {
    render(<OpenInMaps trip={{ origin: FREDERICK, destination: TORONTO, stops: [] }} />);
    for (const name of ["Open in Google Maps", "Open in Apple Maps"]) {
      const link = screen.getByRole("link", { name });
      expect(link).toHaveClass("border-primary/30");
      expect(link.querySelector("img")).toBeNull();
      expect(link.querySelector("svg")).toHaveAttribute("aria-hidden", "true");
    }
  });
});

describe("readable text on orange (≥ 4.5:1)", () => {
  it("the battery prompt uses the foreground color for its text", () => {
    render(
      <PlanSocPrompt lastSoc={0.86} lastRecordedAt={null} pending={false} onSubmit={() => {}} />,
    );
    const prompt = screen.getByTestId("plan-soc-prompt");
    expect(prompt).toHaveClass("text-foreground", "bg-warning/10");
    expect(prompt).not.toHaveClass("text-warning");
  });

  it("orange badges use the foreground color too", () => {
    render(
      <>
        <QualityBadge flag="medium" />
        <ReviewStatusBadge status="needs_review" />
      </>,
    );
    for (const badge of [screen.getByTestId("quality-badge"), screen.getByTestId("review-status")]) {
      expect(badge).toHaveClass("text-foreground");
      expect(badge).not.toHaveClass("text-warning");
    }
  });
});

describe("saved trips in brand purple", () => {
  it("the empty Saved trips list has a faint purple dashed border", () => {
    render(<TripList items={[]} units="imperial" nextHref={null} firstHref={null} />);
    const empty = screen.getByText("No saved plans yet").parentElement!;
    expect(empty).toHaveClass("border-dashed", "border-primary/30");
  });

  it("each saved trip row carries a purple saved mark", () => {
    render(<TripList items={[makeListItem()]} units="imperial" nextHref={null} firstHref={null} />);
    const row = screen.getByRole("listitem");
    expect(row.querySelector("svg.text-primary")).not.toBeNull();
  });

  it("a saved trip's page shows a purple Saved badge; an unsaved one doesn't", () => {
    const { unmount } = render(
      <TripDetail trip={makeDetail(feasiblePlan())} units="metric" />,
    );
    expect(screen.getByTestId("saved-badge")).toHaveTextContent("Saved");
    expect(screen.getByTestId("saved-badge")).toHaveClass("text-primary");
    unmount();

    render(<TripDetail trip={{ ...makeDetail(feasiblePlan()), saved_at: null }} units="metric" />);
    expect(screen.queryByTestId("saved-badge")).not.toBeInTheDocument();
  });
});

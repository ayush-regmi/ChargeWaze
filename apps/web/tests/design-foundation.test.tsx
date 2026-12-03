import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { Logo } from "@/components/brand/logo";
import { MapPane } from "@/components/map/map-pane";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";

describe("Button variants (ADR 0014)", () => {
  it("default is the brand (primary) fill", () => {
    render(<Button>Plan trip</Button>);
    const button = screen.getByRole("button", { name: "Plan trip" });
    expect(button).toHaveClass("bg-primary", "text-primary-foreground");
    expect(button).toHaveAttribute("data-variant", "default");
  });

  it("success is a solid green fill", () => {
    render(<Button variant="success">Accept</Button>);
    expect(screen.getByRole("button", { name: "Accept" })).toHaveClass(
      "bg-success",
      "text-success-foreground",
    );
  });

  it("destructive is a solid red fill with its own foreground", () => {
    render(<Button variant="destructive">Delete account</Button>);
    expect(screen.getByRole("button", { name: "Delete account" })).toHaveClass(
      "bg-destructive",
      "text-destructive-foreground",
    );
  });

  it("keeps the existing variants", () => {
    for (const variant of ["outline", "secondary", "ghost", "link"] as const) {
      expect(buttonVariants({ variant })).toBeTruthy();
    }
    expect(buttonVariants({ variant: "link" })).toContain("text-primary");
  });
});

describe("Badge", () => {
  it("has a brand tone for the user's own things", () => {
    render(<Badge tone="brand">Saved</Badge>);
    expect(screen.getByText("Saved")).toHaveClass("bg-primary/10", "text-primary");
  });
});

describe("Logo", () => {
  it("draws the mark in the fixed brand purple", () => {
    const { container } = render(<Logo />);
    expect(container.querySelector("[aria-hidden]")).toHaveClass("bg-brand", "text-brand-foreground");
    expect(screen.getByText("ChargeWaze")).toBeInTheDocument();
  });
});

describe("MapPane", () => {
  it("renders the map and the list, map first on narrow screens", () => {
    render(
      <MapPane map={<div>the map</div>}>
        <ul>
          <li>a station</li>
        </ul>
      </MapPane>,
    );
    const pane = screen.getByTestId("map-pane");
    const map = screen.getByTestId("map-pane-map");
    expect(map).toHaveTextContent("the map");
    expect(map).toHaveClass("order-1", "lg:sticky", "lg:order-2");
    expect(pane).toHaveTextContent("a station");
  });

  it("can put the map on the left", () => {
    render(
      <MapPane map={<div>m</div>} mapSide="left">
        <p>list</p>
      </MapPane>,
    );
    expect(screen.getByTestId("map-pane-map")).toHaveClass("lg:order-1");
  });
});

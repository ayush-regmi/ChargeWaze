import { render, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { MobileNav, MobileProfileLink, TripsSubnav } from "@/components/nav/mobile-nav";

const nav = vi.hoisted(() => ({ pathname: "/dashboard" }));
vi.mock("next/navigation", () => ({ usePathname: () => nav.pathname }));

describe("MobileNav", () => {
  beforeEach(() => {
    nav.pathname = "/dashboard";
  });

  it("has five tabs; Profile lives in the top bar instead", () => {
    render(<MobileNav />);
    const tabs = within(screen.getByRole("navigation", { name: "Primary" })).getAllByRole("link");
    // Dashboard carries its short label too; CSS shows one of the two.
    expect(tabs.map((a) => [a.textContent, a.getAttribute("href")])).toEqual([
      ["DashboardHome", "/dashboard"],
      ["Trips", "/trips/saved"],
      ["Chargers", "/charging"],
      ["Garage", "/garage"],
      ["Analytics", "/analytics"],
    ]);
  });

  it("labels are 12px (`text-xs`, in rem) and truncate rather than overlap", () => {
    render(<MobileNav />);
    for (const label of document.querySelectorAll("[data-nav-label]")) {
      expect(label).toHaveClass("truncate");
      expect(label.closest("a")).toHaveClass("text-xs", "min-w-0", "flex-1", "@container");
    }
  });

  it("Dashboard switches to Home only when its tab is too narrow", () => {
    render(<MobileNav />);
    const [full, short] = screen
      .getByRole("link", { name: /Dashboard/ })
      .querySelectorAll("[data-nav-label]");
    expect(full).toHaveTextContent("Dashboard");
    expect(full).toHaveClass("hidden", "@min-[3.75rem]:block");
    expect(short).toHaveTextContent("Home");
    expect(short).toHaveClass("@min-[3.75rem]:hidden");
  });

  it.each(["/trips", "/trips/saved", "/trips/history", "/trips/local/x"])(
    "keeps the Trips tab current on %s",
    (pathname) => {
      nav.pathname = pathname;
      render(<MobileNav />);
      expect(screen.getByRole("link", { name: "Trips" })).toHaveAttribute("aria-current", "page");
    },
  );

  it("Profile is an icon link in the top bar, current on /profile", () => {
    nav.pathname = "/profile";
    render(<MobileProfileLink />);
    const link = screen.getByRole("link", { name: "Profile" });
    expect(link).toHaveAttribute("href", "/profile");
    expect(link).toHaveAttribute("aria-current", "page");
  });
});

describe("TripsSubnav", () => {
  it("links the three Trips pages and marks the current one", () => {
    nav.pathname = "/trips/history";
    render(<TripsSubnav />);
    const links = within(screen.getByRole("navigation", { name: "Trips" })).getAllByRole("link");
    expect(links.map((a) => [a.textContent, a.getAttribute("href")])).toEqual([
      ["Plan a trip", "/trips"],
      ["Saved plans", "/trips/saved"],
      ["Drive history", "/trips/history"],
    ]);
    expect(links.filter((a) => a.getAttribute("aria-current") === "page")).toEqual([links[2]]);
  });
});

import { render, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { SidebarNav } from "@/components/nav/sidebar-nav";
import { NAV_ITEMS, TRIPS_LINKS } from "@/lib/nav";

const nav = vi.hoisted(() => ({ pathname: "/dashboard" }));
vi.mock("next/navigation", () => ({ usePathname: () => nav.pathname }));

function current() {
  return screen
    .getAllByRole("link")
    .filter((link) => link.getAttribute("aria-current") === "page")
    .map((link) => link.textContent);
}

describe("SidebarNav", () => {
  beforeEach(() => {
    nav.pathname = "/dashboard";
  });

  it("links every destination, with the three Trips pages under a Trips label", () => {
    render(<SidebarNav />);
    const primary = screen.getByRole("navigation", { name: "Primary" });
    for (const item of NAV_ITEMS.filter((i) => !i.children)) {
      expect(within(primary).getByRole("link", { name: item.label })).toHaveAttribute(
        "href",
        item.href,
      );
    }
    const trips = within(primary).getByRole("list", { name: "Trips" });
    expect(within(trips).getAllByRole("link").map((a) => a.textContent)).toEqual([
      "Plan a trip",
      "Saved plans",
      "Drive history",
    ]);
    expect(within(trips).getAllByRole("link").map((a) => a.getAttribute("href"))).toEqual(
      TRIPS_LINKS.map((l) => l.href),
    );
    // The group label isn't a link of its own.
    expect(within(primary).queryByRole("link", { name: "Trips" })).toBeNull();
  });

  it("uses the sentence-case glossary labels (P7-D10)", () => {
    render(<SidebarNav />);
    expect(screen.getAllByRole("link").map((a) => a.textContent)).toEqual([
      "Dashboard",
      "Plan a trip",
      "Saved plans",
      "Drive history",
      "Chargers",
      "Garage",
      "Analytics",
      "Profile",
    ]);
  });

  it.each([
    ["/dashboard", "Dashboard"],
    ["/trips", "Plan a trip"],
    ["/trips/saved", "Saved plans"],
    ["/trips/0b6e1c2a-6f0e-4d2a-9a51-2f0b7d1c9e11", "Saved plans"],
    ["/trips/local/0b6e1c2a-6f0e-4d2a-9a51-2f0b7d1c9e11", "Saved plans"],
    ["/trips/history", "Drive history"],
    ["/charging/abc", "Chargers"],
    ["/profile", "Profile"],
  ])("on %s marks only %s as the current page", (pathname, label) => {
    nav.pathname = pathname;
    render(<SidebarNav />);
    expect(current()).toEqual([label]);
  });
});

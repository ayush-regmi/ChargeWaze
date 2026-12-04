import {
  BarChart3,
  BookmarkCheck,
  CarFront,
  History,
  LayoutDashboard,
  type LucideIcon,
  Plus,
  Route,
  UserRound,
  Zap,
} from "lucide-react";

/**
 * Navigation shared by the desktop sidebar, the phone tab bar, the phone top
 * bar and the Trips sub-navigation, so the surfaces never drift. Labels follow
 * the UI glossary (sentence case, P7-D10; docs/engineering-guidelines.md
 * "UI copy").
 */
export type NavLink = {
  href: string;
  label: string;
  /**
   * Phone tab bar only: shown instead of `label` when the tab is too narrow
   * for it (large text sizes).
   */
  shortLabel?: string;
  icon: LucideIcon;
  /** Custom active test; defaults to `isActive(pathname, href)`. */
  match?: (pathname: string) => boolean;
};

export type NavItem = NavLink & {
  /**
   * Sits apart at the bottom of the desktop sidebar; on phones it's an icon
   * in the top bar instead of a tab, so the tab bar has room for labels.
   */
  secondary?: boolean;
  /** Sub-pages, always listed under the item in the sidebar. */
  children?: ReadonlyArray<NavLink>;
};

/** True when `pathname` is `href` or one of its sub-routes. */
export function isActive(pathname: string | null, href: string): boolean {
  return pathname !== null && (pathname === href || pathname.startsWith(`${href}/`));
}

/** True when `item` is the page at `pathname` (or the section that holds it). */
export function isItemActive(pathname: string | null, item: NavLink): boolean {
  if (pathname === null) return false;
  return item.match ? item.match(pathname) : isActive(pathname, item.href);
}

/**
 * The Trips section. `/trips` is the planner ("Plan a trip", the action that
 * creates a trip); a saved plan's page (`/trips/{id}`, `/trips/local/{id}`)
 * belongs to Saved plans.
 */
export const TRIPS_LINKS: ReadonlyArray<NavLink> = [
  {
    href: "/trips",
    label: "Plan a trip",
    icon: Plus,
    match: (pathname) => pathname === "/trips",
  },
  {
    href: "/trips/saved",
    label: "Saved plans",
    icon: BookmarkCheck,
    match: (pathname) =>
      pathname.startsWith("/trips/") && !isActive(pathname, "/trips/history"),
  },
  {
    href: "/trips/history",
    label: "Drive history",
    icon: History,
  },
];

export const NAV_ITEMS: ReadonlyArray<NavItem> = [
  { href: "/dashboard", label: "Dashboard", shortLabel: "Home", icon: LayoutDashboard },
  {
    // The phone tab goes to the trips list; the planner is one tap away in
    // the Trips sub-navigation.
    href: "/trips/saved",
    label: "Trips",
    icon: Route,
    match: (pathname) => isActive(pathname, "/trips"),
    children: TRIPS_LINKS,
  },
  { href: "/charging", label: "Chargers", icon: Zap },
  { href: "/garage", label: "Garage", icon: CarFront },
  { href: "/analytics", label: "Analytics", icon: BarChart3 },
  { href: "/profile", label: "Profile", icon: UserRound, secondary: true },
];

import { ChartColumn, PlugZap, Route, type LucideIcon } from "lucide-react";

/**
 * The app pages the landing page shows (P7-F1). Each has a light and a dark
 * screenshot in public/landing/, taken from the public demo account and cut
 * to the page's main column (no sidebar, no demo banner): 1152×720 CSS px at
 * 2.5× scale, saved at 1440 and 2880 px wide as
 * `/landing/{id}-{light|dark}-{1440|2880}.webp`. The Dashboard's car card
 * (`car`) is saved the same way, cropped to the card.
 */
export type ScreenId = "planner" | "charging" | "analytics";

/** A screenshot file: one of the pages, or the Dashboard's car card. */
export type ShotId = ScreenId | "car";

export type Screen = {
  id: ScreenId;
  /** Tab label. */
  label: string;
  /** Caption heading under the screenshot. */
  title: string;
  description: string;
  /** Screenshot alt text. */
  alt: string;
  icon: LucideIcon;
  /** Icon chip colors, from the design tokens (ADR 0014). */
  tone: string;
};

/** In tab order; the first tab is selected by default. */
export const SCREENS: readonly Screen[] = [
  {
    id: "analytics",
    label: "Analytics",
    title: "See what your drives really used",
    description:
      "Energy use by day, week or month, and planned against actual for every drive your car reports, with quality flags and a CSV export.",
    alt: "The analytics page: energy use over time and a table of recent drives.",
    icon: ChartColumn,
    tone: "bg-info/10 text-info",
  },
  {
    id: "planner",
    label: "Trip planner",
    title: "Plan trips around real charging",
    description:
      "Pick a destination and get a route with charging stops: your charge on arrival and departure, time at each charger and total trip time. If the trip can't be done, it says why.",
    alt: "The trip planner: a route on a map with its charging stops listed beside it.",
    icon: Route,
    tone: "bg-primary/10 text-primary",
  },
  {
    id: "charging",
    label: "Charging",
    title: "Find chargers that fit your car",
    description:
      "Stations near any place, filtered to your car's connectors and fast-charging power, on a map beside the list. Save the ones you use as favorites.",
    alt: "The charging page: fast chargers near a place, on a map beside the list.",
    icon: PlugZap,
    tone: "bg-success/10 text-success",
  },
];

export const SCREEN_WIDTH = 1440;
export const SCREEN_HEIGHT = 900;

/** The car card screenshot, at its 1440 px width. */
export const CAR_WIDTH = 1440;
export const CAR_HEIGHT = 369;

export function screenSrc(
  id: ShotId,
  theme: "light" | "dark",
  width: 1440 | 2880 = SCREEN_WIDTH,
) {
  return `/landing/${id}-${theme}-${width}.webp`;
}

export function screenSrcSet(id: ShotId, theme: "light" | "dark") {
  return `${screenSrc(id, theme, 1440)} 1440w, ${screenSrc(id, theme, 2880)} 2880w`;
}

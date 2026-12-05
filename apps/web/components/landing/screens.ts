import { ChartColumn, PlugZap, Route, type LucideIcon } from "lucide-react";

/**
 * The app pages the landing page shows (P7-F1, P7-F14). Each has a light and
 * a dark screenshot in public/landing/, taken from the public demo account
 * (the Tesla Model Y) with the demo banner hidden in the capture only:
 *
 * - Desktop: the page's main column (no sidebar) at 16:10, saved at 1440
 *   and 2880 px wide as `/landing/{id}-{theme}-{1440|2880}.webp`. The
 *   Dashboard's car card (`car`) is saved the same way, cropped to the card.
 * - Phone: the same page at 390 CSS px wide and 3× scale, cropped to one
 *   readable piece (the car card, the plan summary and its stop, the map and
 *   the nearest charger, observed vs estimated consumption), saved at 780 and
 *   1170 px wide as `/landing/{id}-{theme}-phone-{780|1170}.webp`. Shown
 *   below the `sm` breakpoint, where the desktop shots are too small to read.
 *
 * Trips are Washington, DC → New York, NY and chargers are searched near
 * Washington, DC: no home address in any image.
 */
export type ScreenId = "planner" | "charging" | "analytics";

/** A screenshot file: one of the pages, or the Dashboard's car card. */
export type ShotId = ScreenId | "car";

export type Theme = "light" | "dark";

export type Screen = {
  id: ScreenId;
  /** Tab label (glossary P7-D10: "Chargers"). */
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

/** In tab order; the first tab is selected by default (P7-D13). */
export const SCREENS: readonly Screen[] = [
  {
    id: "planner",
    label: "Trip planner",
    title: "Know where you'll charge before you leave",
    description:
      "Pick a destination and get a route with charging stops: your battery at each stop, how long to charge and the total trip time. If the trip can't be done, it says why.",
    alt: "The trip planner: a Washington, DC to New York, NY route on a map, with one charging stop and the arrival battery listed beside it.",
    icon: Route,
    tone: "bg-primary/10 text-primary",
  },
  {
    id: "charging",
    label: "Chargers",
    title: "Find chargers that fit your car",
    description:
      "Fast chargers near any place that work with your car's plug, on a map beside the list. Save the ones you use.",
    alt: "The chargers page: fast chargers near Washington, DC, on a map beside the list.",
    icon: PlugZap,
    tone: "bg-success/10 text-success",
  },
  {
    id: "analytics",
    label: "Analytics",
    title: "See how much energy each drive used",
    description: "Compare it with the planner's estimate.",
    alt: "The analytics page: observed and estimated energy use per mile, week by week.",
    icon: ChartColumn,
    tone: "bg-info/10 text-info",
  },
];

/** Desktop screenshot size at its 1440 px width. */
export const SCREEN_WIDTH = 1440;
export const SCREEN_HEIGHT = 900;

/** The car card desktop screenshot, at its 1440 px width. */
export const CAR_WIDTH = 1440;
export const CAR_HEIGHT = 369;

/** Phone screenshots, at their 1170 px width (heights differ per crop). */
export const PHONE_WIDTH = 1170;
export const PHONE_HEIGHTS: Record<ShotId, number> = {
  car: 939,
  planner: 1422,
  charging: 2154,
  analytics: 1407,
};

export function screenSrc(id: ShotId, theme: Theme, width: 1440 | 2880 = SCREEN_WIDTH) {
  return `/landing/${id}-${theme}-${width}.webp`;
}

export function screenSrcSet(id: ShotId, theme: Theme) {
  return `${screenSrc(id, theme, 1440)} 1440w, ${screenSrc(id, theme, 2880)} 2880w`;
}

export function phoneSrc(id: ShotId, theme: Theme, width: 780 | 1170 = PHONE_WIDTH) {
  return `/landing/${id}-${theme}-phone-${width}.webp`;
}

export function phoneSrcSet(id: ShotId, theme: Theme) {
  return `${phoneSrc(id, theme, 780)} 780w, ${phoneSrc(id, theme, 1170)} 1170w`;
}

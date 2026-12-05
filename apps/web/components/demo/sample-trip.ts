import snapshot from "./sample-trip.json";

/**
 * The demo's Washington, DC → New York, NY plan, saved as a static snapshot
 * (P7-F16) for `/sample-trip`. It's the plan the landing page's planner
 * screenshot shows (`public/landing/planner-*.webp`): the demo's simulated
 * Model Y leaving at its seeded 65 %, Route A, re-measured on
 * chargewaze.vercel.app on 2026-12-05. The landing page's example trip
 * (`components/landing/example-trip.tsx`, P7-F14) quotes the same plan; it's
 * duplicated here on purpose, so keep both in step if the demo seed or the
 * planner changes. A snapshot, not a live plan, so the page opens even while
 * the API sleeps. Only the two cities are named; no address.
 */
export type SampleTripStop = {
  name: string;
  network: string;
  connector: string;
  power_kw: number;
  /** Miles from the start, along the route. */
  mile: number;
  arrive_soc_pct: number;
  depart_soc_pct: number;
  charge_min: number;
};

export type SampleTrip = {
  /** Year and month the plan was made (YYYY-MM). */
  captured: string;
  vehicle: string;
  origin: string;
  destination: string;
  route: { name: string; via: string; distance_mi: number; driving_min: number };
  start_soc_pct: number;
  arrival_soc_pct: number;
  charging_min: number;
  detour_min: number;
  stop_overhead_min: number;
  total_min: number;
  stops: SampleTripStop[];
};

export const SAMPLE_TRIP: SampleTrip = snapshot;

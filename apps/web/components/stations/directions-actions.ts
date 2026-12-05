"use server";

import { requireSessionApi } from "@/lib/session-api";

type Point = { lat: number; lon: number };

export type DrivingRoute = {
  /** Encoded polyline, precision 6 (api §3.15). */
  geometry: string;
  distanceKm: number;
  durationS: number;
};

export type DrivingDirectionsResult =
  | { route: DrivingRoute }
  | { route: null; reason: "no_route" | "no_road_near_point" }
  | { error: "unavailable" | "invalid" };

function validPoint(p: Point | null | undefined): p is Point {
  return (
    !!p &&
    typeof p.lat === "number" &&
    typeof p.lon === "number" &&
    Number.isFinite(p.lat) &&
    Number.isFinite(p.lon) &&
    Math.abs(p.lat) <= 90 &&
    Math.abs(p.lon) <= 180
  );
}

/**
 * The recommended driving route from the user's position to a charger, for
 * the station page map (P7-F18). Uses `POST /api/v1/routes/directions`
 * (api §3.15), the same Mapbox-backed endpoint the trip planner uses; it is
 * allowed for the demo account and stores nothing. The origin is the
 * browser's position, already rounded to about 110 m (ADR 0013); it is never
 * logged here.
 */
export async function getDrivingDirections(input: {
  origin: Point;
  destination: Point;
}): Promise<DrivingDirectionsResult> {
  if (!validPoint(input?.origin) || !validPoint(input?.destination)) {
    return { error: "invalid" };
  }
  const api = await requireSessionApi("/charging");
  try {
    const { data } = await api.POST("/api/v1/routes/directions", {
      body: {
        origin: { lat: input.origin.lat, lon: input.origin.lon },
        destination: { lat: input.destination.lat, lon: input.destination.lon },
      },
    });
    if (!data) return { error: "unavailable" };
    const best = data.routes[0];
    if (!best) return { route: null, reason: data.no_route_reason ?? "no_route" };
    return {
      route: {
        geometry: best.geometry_polyline6,
        distanceKm: best.distance_m / 1000,
        durationS: best.duration_s,
      },
    };
  } catch {
    return { error: "unavailable" };
  }
}

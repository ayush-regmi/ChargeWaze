"use client";

import { useEffect, useMemo, useState, useTransition } from "react";

import { LazyMapView } from "@/components/map/lazy-map-view";
import { MOBILE_MAP_HEIGHT } from "@/components/map/map-pane";
import type { MapRoute, MapStation } from "@/components/map/types";
import { useAutoLocate, type BrowserPoint } from "@/components/places/browser-location";
import { UseMyLocation } from "@/components/places/use-my-location";
import { formatDistanceText, haversineKm } from "@/lib/geo-format";
import type { Station } from "@/lib/stations";
import type { UnitSystem } from "@/lib/units";
import { cn } from "@/lib/utils";

import { getDrivingDirections, type DrivingDirectionsResult } from "./directions-actions";

/** Mapbox needs the two ends more than 50 m apart (api §3.15). */
const AT_STATION_KM = 0.05;

/** "8 h 35 min", "45 min". */
export function formatDriveTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return "";
  const totalMin = Math.max(1, Math.round(seconds / 60));
  const h = Math.floor(totalMin / 60);
  const m = totalMin % 60;
  if (h === 0) return `${m} min`;
  return m === 0 ? `${h} h` : `${h} h ${m} min`;
}


/**
 * The station page map (P7-F18): the charger, and once the browser's location
 * is known, the drive there from it. The location is used without a prompt
 * only if the user already allowed it (`useAutoLocate`, ADR 0013); otherwise
 * "Use my location" asks. Without it the map shows the charger alone. The
 * position isn't kept: it lives in this component's state only.
 */
export function StationDirections({
  station,
  units,
}: {
  station: Pick<Station, "id" | "name" | "location" | "compatible">;
  units: UnitSystem;
}) {
  const [origin, setOrigin] = useState<BrowserPoint | null>(null);
  const [result, setResult] = useState<DrivingDirectionsResult | null>(null);
  const [pending, startTransition] = useTransition();
  const { lat, lon } = station.location;

  useAutoLocate((p) => setOrigin(p), origin === null);

  // Too close for a route: the API needs the ends more than 50 m apart.
  const atStation = origin !== null && haversineKm(origin, { lat, lon }) < AT_STATION_KM;

  useEffect(() => {
    if (!origin || atStation) return;
    let cancelled = false;
    startTransition(async () => {
      const next = await getDrivingDirections({ origin, destination: { lat, lon } });
      if (!cancelled) setResult(next);
    });
    return () => {
      cancelled = true;
    };
  }, [origin, atStation, lat, lon]);

  const route = !atStation && result && "route" in result ? result.route : null;
  const routes = useMemo<MapRoute[]>(
    () => (route ? [{ index: 0, geometry_polyline6: route.geometry }] : []),
    [route],
  );
  const stations = useMemo<MapStation[]>(
    () => [{ id: station.id, location: { lat, lon }, name: station.name, compatible: station.compatible }],
    [station.id, station.name, station.compatible, lat, lon],
  );

  let message: string | null = null;
  if (!origin) message = "Use your location to see the drive to this charger.";
  else if (atStation) message = "You're at this charger.";
  else if (pending || !result) message = "Finding the drive here…";
  else if ("error" in result) message = "Couldn't get directions right now. The map apps below still work.";
  else if (!result.route) message = "No driving route found from your location.";

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p role="status" className="text-sm">
          {route && !pending ? (
            <>
              <span className="font-medium">{formatDriveTime(route.durationS)}</span>
              <span className="text-muted-foreground">
                {" "}
                · {formatDistanceText(route.distanceKm, units)} drive from your location
              </span>
            </>
          ) : (
            <span className="text-muted-foreground">{message}</span>
          )}
        </p>
        {origin ? null : <UseMyLocation onLocate={setOrigin} />}
      </div>
      <div className={cn(MOBILE_MAP_HEIGHT, "lg:h-96")}>
        <LazyMapView
          label={`Map of ${station.name}`}
          stations={stations}
          routes={routes}
          selectedRouteIndex={route ? 0 : null}
          center={origin}
          centerTone="live"
          className="h-full"
        />
      </div>
    </div>
  );
}

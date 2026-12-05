"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState, useTransition } from "react";

import { DataAttribution } from "@/components/map/attribution";
import { LazyMapView } from "@/components/map/lazy-map-view";
import { MapPane } from "@/components/map/map-pane";
import type { Place } from "@/components/places/actions";
import { PlaceSearch } from "@/components/places/place-search";
import { useAutoLocate } from "@/components/places/browser-location";
import { UseMyLocation } from "@/components/places/use-my-location";
import { StationCard } from "@/components/stations/station-card";
import { StationFilters } from "@/components/stations/station-filters";
import type { MatchCriteria } from "@/components/stations/station-match";
import { StationsEmpty, StationsError } from "@/components/stations/station-states";
import { Button } from "@/components/ui/button";
import { formatDistanceText } from "@/lib/geo-format";
import {
  effectiveConnectors,
  sortByDistance,
  type ChargingFilters,
  type ConnectorType,
  type Station,
  type StationsErrorCode,
} from "@/lib/stations";
import type { UnitSystem } from "@/lib/units";

import {
  DEFAULT_CHARGING_FILTERS,
  hasPowerFilters,
  normalizeRadius,
  serializeChargingFilters,
  withRadius,
} from "./charging-filters";
import { withView, type ChargingTab, type FavoriteStation } from "./charging-tab";
import { useUrlFilters } from "./use-url-filters";

const MY_LOCATION = "My location";

export type ChargingVehicle = {
  id: string;
  title: string;
  /** The vehicle's connectors that stations use; empty when unknown. */
  connectors: ConnectorType[];
};

export type ChargingResult = {
  items: Station[];
  /** True when the provider had more stations than this page shows. */
  more: boolean;
  unknownPowerCount: number;
};

/** `/charging` for a filter state; the default radius is null (see charging-filters). */
export function chargingHref(filters: ChargingFilters): string {
  const qs = serializeChargingFilters(filters);
  return qs ? `/charging?${qs}` : "/charging";
}

/**
 * The interactive part of `/charging`: location source, filters, map and
 * list. Every change goes into the URL; the server page reloads the stations
 * for it, so a hard reload or a shared link shows the same results.
 */
export function ChargingView({
  filters,
  units,
  vehicle,
  result,
  error,
  networkOptions,
  view = "nearby",
  favorites = null,
}: {
  filters: ChargingFilters;
  units: UnitSystem;
  vehicle: ChargingVehicle | null;
  result: ChargingResult | null;
  error: StationsErrorCode | null;
  networkOptions: string[];
  view?: ChargingTab;
  /** The user's favorites, newest first; null when they couldn't be loaded. */
  favorites?: FavoriteStation[] | null;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  // `filters` is what the current results were loaded for; `current` also
  // holds edits whose navigation hasn't finished. Every edit builds on
  // `current`, so a quick second edit doesn't drop the first.
  const [current, setCurrent] = useUrlFilters(filters);

  const go = (edit: ChargingFilters, mode: "push" | "replace" = "replace") => {
    // Picking the default radius stores null, as the URL it lands on does.
    const next = normalizeRadius(edit, units);
    setCurrent(next);
    startTransition(() => {
      router[mode](chargingHref(next), { scroll: false });
    });
  };

  const center = filters.location;
  // The browser's position is drawn green on the map (ADR 0014: live).
  const centerTone = center?.label === MY_LOCATION ? "live" : "default";
  // What the shown results were searched with: each card says which of its
  // connectors meet it (P7-F18).
  const vehicleConnectors = vehicle?.connectors;
  const match = useMemo<MatchCriteria>(
    () => ({
      connectors: effectiveConnectors(filters, vehicleConnectors ?? []),
      level: filters.level,
      minPowerKw: filters.minPowerKw,
    }),
    [filters, vehicleConnectors],
  );
  const rows = useMemo(
    () => (result && center ? sortByDistance(result.items, center) : []),
    [result, center],
  );
  const mapStations = useMemo(
    () =>
      rows.map(({ station }) => ({
        id: station.id,
        location: station.location,
        name: station.name,
        compatible: station.compatible,
      })),
    [rows],
  );
  const detailQuery = serializeChargingFilters(current);
  // Undefined (no star shown) when the favorites couldn't be loaded.
  const favoriteIds = useMemo(
    () => (favorites ? new Set(favorites.map((f) => f.id)) : null),
    [favorites],
  );

  const selectStation = (id: string) => {
    setSelectedId(id);
    document
      .querySelector(`[data-station-id="${CSS.escape(id)}"]`)
      ?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  };

  const onPlace = (place: Place) => {
    setSelectedId(null);
    go(
      { ...current, location: { lat: place.location.lat, lon: place.location.lon, label: place.name } },
      "push",
    );
  };

  const setMyLocation = (p: { lat: number; lon: number }, mode: "push" | "replace") => {
    setSelectedId(null);
    go({ ...current, location: { ...p, label: MY_LOCATION } }, mode);
  };
  // With no place yet, use the browser's location if the user already allowed
  // it (ADR 0013). `replace`, so Back doesn't land on the empty page first.
  // Gated on `current` (which includes a place picked whose navigation hasn't
  // finished), not the server's `filters`: picking a place turns this off,
  // which cancels a read still in flight. The callback re-checks too.
  useAutoLocate(
    (p) => {
      if (current.location === null) setMyLocation(p, "replace");
    },
    view === "nearby" && current.location === null,
  );

  const tabs = (
    <ChargingTabs
      view={view}
      nearbyHref={chargingHref(current)}
      favoritesHref={withView(chargingHref(current), "favorites")}
    />
  );

  if (view === "favorites") {
    return (
      <div className="space-y-5">
        {tabs}
        <FavoritesPanel
          favorites={favorites}
          center={center}
          centerTone={centerTone}
          units={units}
          detailQuery={detailQuery}
          onChange={() => startTransition(() => router.refresh())}
          pending={pending}
        />
      </div>
    );
  }

  const map = (
    <LazyMapView
      label="Chargers map"
      center={center}
      centerTone={centerTone}
      stations={mapStations}
      selectedStationId={selectedId}
      onSelect={selectStation}
      className="h-full"
    />
  );

  return (
    <div className="space-y-5">
      {tabs}
      <div className="flex flex-wrap items-end gap-3">
        <PlaceSearch
          key={current.location ? `${current.location.lat},${current.location.lon}` : "none"}
          label="Search near"
          near={current.location}
          initialValue={current.location?.label ?? ""}
          onSelect={onPlace}
          className="min-w-64 flex-1"
        />
        <UseMyLocation onLocate={(p) => setMyLocation(p, "push")} />
      </div>

      {/* The map is always shown (ADR 0013): the whole US until there's a place. */}
      <MapPane map={map}>
        <div className="space-y-5">
          {vehicle === null ? (
            <p className="rounded-md bg-muted px-3 py-2 text-sm text-foreground">
              Showing every connector type.{" "}
              <Link href="/garage" className="font-medium underline-offset-2 hover:underline">
                Connect a vehicle
              </Link>{" "}
              to filter by its connectors and see which chargers are compatible.
            </p>
          ) : vehicle.connectors.length === 0 ? (
            <p className="rounded-md bg-muted px-3 py-2 text-sm text-foreground">
              Your {vehicle.title}&apos;s connectors aren&apos;t set, so compatibility can&apos;t
              be checked.{" "}
              <Link
                href={`/garage/${vehicle.id}`}
                className="font-medium underline-offset-2 hover:underline"
              >
                Add them in the Garage
              </Link>
              .
            </p>
          ) : null}

          <StationFilters
            filters={withRadius(current, units)}
            units={units}
            vehicleConnectors={vehicle?.connectors ?? []}
            networkOptions={networkOptions}
            compact
            onChange={(next) => go(next)}
          />

          <section aria-label="Chargers" aria-busy={pending || undefined} className="space-y-3">
            {center === null ? (
              <StationsEmpty>
                Search for a place or use your location to find chargers nearby.
              </StationsEmpty>
            ) : error ? (
              <StationsError
                code={error}
                onRetry={() => startTransition(() => router.refresh())}
                onReset={() => go({ ...DEFAULT_CHARGING_FILTERS, location: current.location })}
              />
            ) : result ? (
              <>
                <p role="status" className="text-sm text-muted-foreground">
                  {pending
                    ? "Updating…"
                    : `${rows.length} ${rows.length === 1 ? "charger" : "chargers"}${
                        center.label ? ` near ${center.label}` : ""
                      }`}
                  {!pending && result.unknownPowerCount > 0
                    ? ` · ${result.unknownPowerCount} with unknown power`
                    : null}
                </p>
                {result.more ? (
                  <p className="text-xs text-muted-foreground">
                    Showing the nearest {rows.length}. Narrow the filters or the radius to see
                    others.
                  </p>
                ) : null}
                {rows.length === 0 ? (
                  hasPowerFilters(current) ? (
                    <StationsEmpty>
                      <span className="block">
                        No chargers match these filters. Level 2 or lower-power chargers may be
                        nearby.
                      </span>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        className="mt-3"
                        onClick={() => go({ ...current, level: null, minPowerKw: null })}
                      >
                        Show all levels and power
                      </Button>
                    </StationsEmpty>
                  ) : (
                    <StationsEmpty />
                  )
                ) : (
                  <ol className="space-y-2">
                    {rows.map(({ station, distanceKm }) => (
                      <li key={station.id}>
                        <StationCard
                          station={station}
                          href={`/charging/${station.id}${detailQuery ? `?${detailQuery}` : ""}`}
                          distanceText={formatDistanceText(distanceKm, units)}
                          selected={station.id === selectedId}
                          onSelect={setSelectedId}
                          favorite={favoriteIds ? favoriteIds.has(station.id) : undefined}
                          match={match}
                        />
                      </li>
                    ))}
                  </ol>
                )}
              </>
            ) : null}
            <DataAttribution />
          </section>
        </div>
      </MapPane>
    </div>
  );
}

function ChargingTabs({
  view,
  nearbyHref,
  favoritesHref,
}: {
  view: ChargingTab;
  nearbyHref: string;
  favoritesHref: string;
}) {
  const tab = (active: boolean) =>
    active
      ? "border-foreground text-foreground"
      : "border-transparent text-muted-foreground hover:text-foreground";
  return (
    <nav
      aria-label="Chargers views"
      className="flex gap-4 border-b border-border text-sm font-medium"
    >
      <Link
        href={nearbyHref}
        aria-current={view === "nearby" ? "page" : undefined}
        className={`-mb-px border-b-2 pb-2 ${tab(view === "nearby")}`}
      >
        Nearby
      </Link>
      <Link
        href={favoritesHref}
        aria-current={view === "favorites" ? "page" : undefined}
        className={`-mb-px border-b-2 pb-2 ${tab(view === "favorites")}`}
      >
        Favorites
      </Link>
    </nav>
  );
}

/**
 * The Favorites tab: every starred station, wherever it is. Nearest first when
 * a place is set, otherwise newest favorite first. Unstarring one refreshes
 * the list, so it drops out.
 */
function FavoritesPanel({
  favorites,
  center,
  centerTone,
  units,
  detailQuery,
  onChange,
  pending,
}: {
  favorites: FavoriteStation[] | null;
  center: ChargingFilters["location"];
  centerTone: "default" | "live";
  units: UnitSystem;
  detailQuery: string;
  onChange: () => void;
  pending: boolean;
}) {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const rows = useMemo(() => {
    if (!favorites) return [];
    return center
      ? sortByDistance(favorites, center)
      : favorites.map((station) => ({ station, distanceKm: null as number | null }));
  }, [favorites, center]);
  const mapStations = useMemo(
    () =>
      rows.map(({ station }) => ({
        id: station.id,
        location: station.location,
        name: station.name,
        compatible: station.compatible,
      })),
    [rows],
  );

  if (favorites === null) {
    return (
      <p role="alert" className="text-sm text-destructive">
        Couldn&apos;t load your favorite chargers. Please refresh to try again.
      </p>
    );
  }
  if (favorites.length === 0) {
    return (
      <StationsEmpty>
        No favorite chargers yet. Star a charger to keep it here.
      </StationsEmpty>
    );
  }
  return (
    <MapPane
      map={
        <LazyMapView
          label="Favorite chargers map"
          center={center}
          centerTone={centerTone}
          stations={mapStations}
          selectedStationId={selectedId}
          onSelect={setSelectedId}
          className="h-full"
        />
      }
    >
      <section
        aria-label="Favorite chargers"
        aria-busy={pending || undefined}
        className="space-y-3"
      >
        <p role="status" className="text-sm text-muted-foreground">
          {pending
            ? "Updating…"
            : `${rows.length} favorite ${rows.length === 1 ? "charger" : "chargers"}`}
        </p>
        <ol className="space-y-2">
          {rows.map(({ station, distanceKm }) => (
            <li key={station.id}>
              <StationCard
                station={station}
                // Carry the tab so "Back" on the station page returns here.
                href={withView(
                  `/charging/${station.id}${detailQuery ? `?${detailQuery}` : ""}`,
                  "favorites",
                )}
                distanceText={distanceKm === null ? null : formatDistanceText(distanceKm, units)}
                selected={station.id === selectedId}
                onSelect={setSelectedId}
                favorite
                onFavoriteChange={onChange}
              />
            </li>
          ))}
        </ol>
        <DataAttribution />
      </section>
    </MapPane>
  );
}

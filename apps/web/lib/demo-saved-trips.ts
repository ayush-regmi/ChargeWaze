"use client";

import { useMemo, useSyncExternalStore } from "react";

import type { TripDetailData } from "@/components/trips/trip-detail";
import type { TripListItem } from "@/components/trips/trip-list";
import type { PlanResponse } from "@/lib/plan-format";

/**
 * Trips the shared public demo account saves (ADR 0012). The demo is
 * read-only on the server, so "Save trip" keeps the whole plan in this
 * browser's localStorage instead of the database: each visitor sees only
 * their own saves, nothing reaches the server, and the saves survive the
 * daily demo reseed (which deletes the account's plans from the database).
 *
 * The stored plan is the `POST /routes/plan` response, the same body the API
 * keeps for a saved trip, so the trip page renders it unchanged.
 */

export const BROWSER_TRIPS_KEY = "chargewaze:demo-saved-trips:v1";
/** Most trips kept per browser; saving another drops the oldest. */
export const MAX_BROWSER_TRIPS = 20;

const CHANGE_EVENT = "chargewaze:demo-saved-trips";
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export type BrowserTrip = { id: string; savedAt: string; plan: PlanResponse };

function storage(): Storage | null {
  try {
    return typeof window === "undefined" ? null : window.localStorage;
  } catch {
    return null; // Storage disabled (some private modes)
  }
}

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === "object" && v !== null;
}

/** A `PlanEndpointOut`: the list and trip page read its `label` and coordinates. */
function isEndpoint(v: unknown): boolean {
  return (
    isRecord(v) &&
    Number.isFinite(v.lat) &&
    Number.isFinite(v.lon) &&
    (v.label === null || typeof v.label === "string")
  );
}

/** A `PlanStopOut` far enough to render: the trip page reads `stop.station.*`. */
function isStop(v: unknown): boolean {
  return isRecord(v) && isRecord(v.station);
}

function isTrip(v: unknown): v is BrowserTrip {
  if (typeof v !== "object" || v === null) return false;
  const t = v as Record<string, unknown>;
  const plan = t.plan as Record<string, unknown> | null;
  return (
    typeof t.id === "string" &&
    UUID_RE.test(t.id) &&
    typeof t.savedAt === "string" &&
    !Number.isNaN(Date.parse(t.savedAt)) &&
    typeof plan === "object" &&
    plan !== null &&
    plan.trip_id === t.id &&
    (plan.status === "feasible" || plan.status === "infeasible") &&
    typeof plan.created_at === "string" &&
    isEndpoint(plan.origin) &&
    isEndpoint(plan.destination) &&
    Array.isArray(plan.stops) &&
    plan.stops.every(isStop)
  );
}

/** Trips in `raw` (the stored JSON), newest first. Anything unreadable is dropped. */
export function parseBrowserTrips(raw: string | null): BrowserTrip[] {
  if (!raw) return [];
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return [];
  }
  if (!Array.isArray(data)) return [];
  return data
    .filter(isTrip)
    .sort((a, b) => Date.parse(b.savedAt) - Date.parse(a.savedAt));
}

function write(trips: BrowserTrip[]): boolean {
  const store = storage();
  if (!store) return false;
  try {
    store.setItem(BROWSER_TRIPS_KEY, JSON.stringify(trips));
  } catch {
    return false; // Quota exceeded or storage disabled
  }
  window.dispatchEvent(new Event(CHANGE_EVENT));
  return true;
}

export function listBrowserTrips(): BrowserTrip[] {
  return parseBrowserTrips(storage()?.getItem(BROWSER_TRIPS_KEY) ?? null);
}

export function getBrowserTrip(id: string): BrowserTrip | null {
  return listBrowserTrips().find((t) => t.id === id) ?? null;
}

/**
 * Keep `plan` in this browser, replacing an earlier save of the same plan and
 * dropping the oldest beyond {@link MAX_BROWSER_TRIPS}. Returns the saved
 * trip, or `null` when the browser won't store it.
 */
export function saveBrowserTrip(plan: PlanResponse, now: Date = new Date()): BrowserTrip | null {
  const trip: BrowserTrip = { id: plan.trip_id, savedAt: now.toISOString(), plan };
  if (!isTrip(trip)) return null;
  const rest = listBrowserTrips().filter((t) => t.id !== trip.id);
  return write([trip, ...rest].slice(0, MAX_BROWSER_TRIPS)) ? trip : null;
}

export function deleteBrowserTrip(id: string): void {
  write(listBrowserTrips().filter((t) => t.id !== id));
}

/** A row for `TripList`, built from the stored plan the way the API builds one. */
export function toTripListItem(trip: BrowserTrip): TripListItem {
  const { plan } = trip;
  return {
    id: trip.id,
    vehicle_id: plan.vehicle_id,
    origin_label: plan.origin.label,
    destination_label: plan.destination.label,
    status: "planned",
    plan_status: plan.status,
    distance_km: plan.route?.distance_km ?? null,
    total_minutes: plan.totals?.total_minutes ?? null,
    stop_count: plan.stops.length,
    created_at: plan.created_at,
    saved_at: trip.savedAt,
  };
}

/** The shape `GET /trips/{id}` returns, so `TripDetail` renders it unchanged. */
export function toTripDetail(trip: BrowserTrip): TripDetailData {
  return {
    id: trip.id,
    vehicle_id: trip.plan.vehicle_id,
    status: "planned",
    plan_status: trip.plan.status,
    created_at: trip.plan.created_at,
    saved_at: trip.savedAt,
    plan: trip.plan as unknown as TripDetailData["plan"],
    observation: null,
  };
}

function subscribe(onChange: () => void): () => void {
  window.addEventListener(CHANGE_EVENT, onChange);
  window.addEventListener("storage", onChange); // other tabs
  return () => {
    window.removeEventListener(CHANGE_EVENT, onChange);
    window.removeEventListener("storage", onChange);
  };
}

/**
 * Browser-saved trips, newest first, kept in sync with saves and deletes in
 * this tab and others. `null` during server rendering and hydration.
 */
export function useBrowserTrips(): BrowserTrip[] | null {
  const raw = useSyncExternalStore(
    subscribe,
    () => storage()?.getItem(BROWSER_TRIPS_KEY) ?? "",
    () => null,
  );
  return useMemo(() => (raw === null ? null : parseBrowserTrips(raw)), [raw]);
}

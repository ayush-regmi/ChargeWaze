"use client";

import { useEffect, useRef } from "react";

import { roundCoord } from "@/lib/geo-format";

export type BrowserPoint = { lat: number; lon: number };

/**
 * Decimal places kept from a browser position (ADR 0013): 3 is about 110 m,
 * close enough for "chargers near me" or a trip origin. The point goes into
 * page URLs, which end up in browser history and host request logs.
 */
export const BROWSER_LOCATION_DECIMALS = 3;

export function roundBrowserPoint(lat: number, lon: number): BrowserPoint {
  return {
    lat: roundCoord(lat, BROWSER_LOCATION_DECIMALS),
    lon: roundCoord(lon, BROWSER_LOCATION_DECIMALS),
  };
}

export const GEOLOCATION_OPTIONS: PositionOptions = {
  enableHighAccuracy: false,
  timeout: 10_000,
  maximumAge: 300_000,
};

/**
 * Uses the browser's location on page load **only if the user has already
 * allowed it** for this site (ADR 0013). It never triggers the permission
 * prompt: when permission hasn't been decided, was denied, or the browser
 * can't say (no Permissions API), nothing happens and the "Use my location"
 * button stays the way in. It tries at most once per mount, the first time
 * `enabled` is true (e.g. no place chosen yet), so clearing a place later
 * doesn't snap back to the user's position. The position is rounded and
 * handed to `onLocate`. A nearby search doesn't keep it; a planned trip stores
 * its start like any other (ADR 0013).
 */
export function useAutoLocate(onLocate: (point: BrowserPoint) => void, enabled: boolean) {
  const onLocateRef = useRef(onLocate);
  useEffect(() => {
    onLocateRef.current = onLocate;
  });
  // Set once the attempt has an answer (a position, or a reason there won't
  // be one). Not before: a cancelled attempt (unmount, or React running the
  // effect twice in development) must not count.
  const done = useRef(false);

  useEffect(() => {
    if (!enabled || done.current) return;
    if (typeof navigator === "undefined") return;
    const { permissions, geolocation } = navigator;
    if (!permissions?.query || !geolocation) {
      done.current = true;
      return;
    }

    let cancelled = false;
    permissions
      .query({ name: "geolocation" })
      .then((status) => {
        if (cancelled) return;
        if (status.state !== "granted") {
          done.current = true;
          return;
        }
        geolocation.getCurrentPosition(
          (pos) => {
            if (cancelled) return;
            done.current = true;
            onLocateRef.current(roundBrowserPoint(pos.coords.latitude, pos.coords.longitude));
          },
          // A failed silent read stays silent: the button still works.
          () => {
            if (!cancelled) done.current = true;
          },
          GEOLOCATION_OPTIONS,
        );
      })
      .catch(() => {
        if (!cancelled) done.current = true;
      });
    return () => {
      cancelled = true;
    };
  }, [enabled]);
}

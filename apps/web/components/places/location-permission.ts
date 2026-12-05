"use client";

import { useCallback, useEffect, useState } from "react";

/**
 * What the browser says about location for this site. "unknown" until it
 * answers, and for good where it can't (no Permissions API): the page then
 * behaves as before P7-F19, with just the "Use my location" button.
 */
export type LocationPermission = "unknown" | PermissionState;

/**
 * The permission state the browser reported when the user dismissed a hint
 * (the ask or the "blocked" help). Hints show only in these two states.
 */
export type LocationHint = "prompt" | "denied";

/**
 * Remembers, in this browser only, that the user dismissed the location
 * hints (or that location already worked once), so the pages don't nag on
 * every view. The value is the permission state reported at the time: every
 * hint stays hidden while the browser still reports it, and shows again once
 * it changes (say from "prompt" to blocked in site settings).
 */
export const LOCATION_HINT_STORAGE_KEY = "cw-location-hint-dismissed";

export function readDismissedHint(): LocationHint | null {
  try {
    const value = window.localStorage.getItem(LOCATION_HINT_STORAGE_KEY);
    return value === "prompt" || value === "denied" ? value : null;
  } catch {
    // Storage can be off (private mode, blocked site data): show the hint.
    return null;
  }
}

export function writeDismissedHint(hint: LocationHint) {
  try {
    window.localStorage.setItem(LOCATION_HINT_STORAGE_KEY, hint);
  } catch {
    // Nothing to do: the hint shows again next time.
  }
}

/**
 * The geolocation permission for this site, kept current: the Permissions API
 * fires `change` when the user answers the browser prompt or edits site
 * settings. Never prompts by itself (ADR 0013). Also returns the hint the user
 * dismissed earlier and a way to dismiss one.
 */
export function useLocationPermission(): {
  permission: LocationPermission;
  dismissed: LocationHint | null;
  dismiss: (hint: LocationHint) => void;
} {
  const [permission, setPermission] = useState<LocationPermission>("unknown");
  const [dismissed, setDismissed] = useState<LocationHint | null>(null);

  useEffect(() => {
    if (typeof navigator === "undefined") return;
    const { permissions, geolocation } = navigator;
    if (!permissions?.query || !geolocation) return;

    let cancelled = false;
    let status: PermissionStatus | null = null;
    const onChange = () => {
      if (!cancelled && status) setPermission(status.state);
    };
    permissions
      .query({ name: "geolocation" })
      .then((result) => {
        if (cancelled) return;
        status = result;
        setDismissed(readDismissedHint());
        setPermission(result.state);
        // Some browsers (and test fakes) hand back a plain object.
        if (typeof result.addEventListener === "function") {
          result.addEventListener("change", onChange);
        }
      })
      .catch(() => {
        // An unknown permission name or a failing query: stay "unknown".
      });
    return () => {
      cancelled = true;
      if (status && typeof status.removeEventListener === "function") {
        status.removeEventListener("change", onChange);
      }
    };
  }, []);

  const dismiss = useCallback((hint: LocationHint) => {
    writeDismissedHint(hint);
    setDismissed(hint);
  }, []);

  return { permission, dismissed, dismiss };
}

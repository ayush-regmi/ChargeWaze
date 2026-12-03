"use client";

import { LocateFixed } from "lucide-react";
import { useState } from "react";

import { Button } from "@/components/ui/button";

import { GEOLOCATION_OPTIONS, roundBrowserPoint } from "./browser-location";

type GeoError = "denied" | "unavailable" | "unsupported";

function errorText(e: GeoError): string {
  if (e === "denied") return "Location access was blocked. Search for a place instead.";
  if (e === "unsupported") return "This browser can't share its location.";
  return "Couldn't get your location. Search for a place instead.";
}

/**
 * Browser geolocation on request (Phase 3 D12, ADR 0013). Green, because
 * "my location" is live data (ADR 0014). The browser only
 * asks for permission when the user presses the button; once it's allowed,
 * pages also use it on load (`useAutoLocate`). The position is rounded
 * (`roundBrowserPoint`), passed to the caller and sent to our API in the
 * request. A nearby search doesn't keep it; a planned trip stores its start
 * like any other (ADR 0013).
 */
export function UseMyLocation({
  onLocate,
  label = "Use my location",
}: {
  onLocate: (point: { lat: number; lon: number }) => void;
  label?: string;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<GeoError | null>(null);

  const locate = () => {
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      setError("unsupported");
      return;
    }
    setBusy(true);
    setError(null);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setBusy(false);
        onLocate(roundBrowserPoint(pos.coords.latitude, pos.coords.longitude));
      },
      (err) => {
        setBusy(false);
        setError(err.code === err.PERMISSION_DENIED ? "denied" : "unavailable");
      },
      GEOLOCATION_OPTIONS,
    );
  };

  return (
    <div className="space-y-1">
      <Button
        type="button"
        variant="outline"
        onClick={locate}
        disabled={busy}
        className="border-success/40 text-success hover:bg-success/10 hover:text-success"
      >
        <LocateFixed aria-hidden />
        {busy ? "Locating…" : label}
      </Button>
      {error ? (
        <p role="alert" className="text-xs text-destructive">
          {errorText(error)}
        </p>
      ) : null}
    </div>
  );
}

"use client";

import { LocateFixed, MapPinOff } from "lucide-react";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

import { GEOLOCATION_OPTIONS, roundBrowserPoint } from "./browser-location";
import { useLocationPermission } from "./location-permission";

type GeoError = "denied" | "unavailable" | "unsupported";

function errorText(e: GeoError): string {
  if (e === "denied") {
    return "Location access is blocked. Allow it in your browser's site settings, or search for a place instead.";
  }
  if (e === "unsupported") return "This browser can't share its location.";
  return "Couldn't get your location. Search for a place instead.";
}

/**
 * Browser geolocation on request (Phase 3 D12, ADR 0013). Green, because
 * "my location" is live data (ADR 0014). The browser only asks for
 * permission when the user presses a button; once it's allowed, pages also
 * use it on load (`useAutoLocate`). The position is rounded
 * (`roundBrowserPoint`), passed to the caller and sent to our API in the
 * request. A nearby search doesn't keep it; a planned trip stores its start
 * like any other (ADR 0013).
 *
 * Location ask (P7-F19). Where the Permissions API answers:
 * - not decided yet: a short explanation with **Allow location** (which
 *   opens the browser's prompt) and **Not now**, in place of the button;
 * - blocked: how to turn it back on in the browser's site settings;
 * - allowed: just the button (the page has already located the user).
 * Blocked wins over the ask. Dismissing either hint hides both in this
 * browser until the permission the browser reports changes
 * (`location-permission.ts`); so does location working once.
 * Without the Permissions API (older Safari), only the button shows.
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
  const { permission, dismissed, dismiss } = useLocationPermission();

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
        // It worked once: don't ask again in this browser, even where the
        // permission reads "prompt" on every visit (Safari).
        dismiss("prompt");
        onLocate(roundBrowserPoint(pos.coords.latitude, pos.coords.longitude));
      },
      (err) => {
        setBusy(false);
        setError(err.code === err.PERMISSION_DENIED ? "denied" : "unavailable");
      },
      GEOLOCATION_OPTIONS,
    );
  };

  // Hints need the Permissions API: without it (permission "unknown") the
  // plain button and its error text stay the way in, as before P7-F19.
  // A refused browser prompt counts as blocked even while the API still
  // reports "prompt", and blocked wins: the ask never shows over a denial.
  const reported = permission === "prompt" || permission === "denied" ? permission : null;
  const blocked = permission === "denied" || (reported !== null && error === "denied");
  // A dismissal hides every hint until the reported permission changes, so
  // the two cards can't take turns (Codex review on #115).
  const hint =
    reported === null || dismissed === reported ? null : blocked ? "denied" : "prompt";
  const dismissHints = () => {
    if (reported === null) return;
    setError(null);
    dismiss(reported);
  };

  if (hint === "prompt") {
    return (
      <LocationHintCard
        tone="ask"
        icon={<LocateFixed aria-hidden className="size-4 text-success" />}
        title="Use your location?"
        body="Allow location access to search from where you are. It's rounded to about 100 m."
        // A timeout or unavailable position leaves the permission at
        // "prompt"; say so here instead of silently resetting the button.
        message={error && error !== "denied" ? errorText(error) : null}
      >
        <Button type="button" variant="success" size="sm" onClick={locate} disabled={busy}>
          {busy ? "Locating…" : "Allow location"}
        </Button>
        <Button type="button" variant="ghost" size="sm" onClick={dismissHints}>
          Not now
        </Button>
      </LocationHintCard>
    );
  }

  if (hint === "denied") {
    return (
      <LocationHintCard
        tone="blocked"
        icon={<MapPinOff aria-hidden className="size-4 text-muted-foreground" />}
        title="Location is blocked for this site."
        body="To use it, open your browser's site settings (the icon next to the address bar), allow Location, then reload. Or search for a place."
      >
        <Button type="button" variant="ghost" size="sm" onClick={dismissHints}>
          Got it
        </Button>
      </LocationHintCard>
    );
  }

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

/**
 * The location ask or the "blocked" help. Takes a full row (`basis-full`) so
 * it drops under the search box in the pages' wrapping toolbars.
 */
function LocationHintCard({
  tone,
  icon,
  title,
  body,
  message = null,
  children,
}: {
  tone: "ask" | "blocked";
  icon: React.ReactNode;
  title: string;
  body: string;
  /** A failed location read, shown under the explanation. */
  message?: string | null;
  children: React.ReactNode;
}) {
  return (
    <section
      aria-label="Location access"
      data-testid="location-hint"
      data-hint={tone}
      className={cn(
        "flex w-full basis-full flex-wrap items-center gap-x-4 gap-y-2 rounded-lg border px-4 py-3 text-sm",
        tone === "ask" ? "border-success/30 bg-success/5" : "border-border bg-muted/50",
      )}
    >
      <div className="flex min-w-0 flex-1 basis-64 items-start gap-2.5">
        <span className="mt-0.5 shrink-0">{icon}</span>
        <div className="space-y-1">
          <p>
            <span className="font-medium">{title}</span>{" "}
            <span className="text-muted-foreground">{body}</span>
          </p>
          {message ? (
            <p role="alert" className="text-xs text-destructive">
              {message}
            </p>
          ) : null}
        </div>
      </div>
      <div className="flex shrink-0 gap-2">{children}</div>
    </section>
  );
}

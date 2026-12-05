import { Check } from "lucide-react";
import Link from "next/link";

import { networkLabel } from "@/lib/networks";
import { splitStationName, stationNetworkLine } from "@/lib/station-name";
import { cn } from "@/lib/utils";
import {
  connectorDetail,
  connectorLabel,
  hasUnknownPower,
  type Station,
  type StationConnector,
} from "@/lib/stations";

import { FavoriteToggle } from "./favorite-toggle";
import { isOpenCriteria, matchStation, matchSummary, type MatchCriteria } from "./station-match";

export function ConnectorChips({
  connectors,
  label = "Connectors",
}: {
  connectors: readonly StationConnector[];
  label?: string;
}) {
  if (connectors.length === 0) {
    return <p className="text-xs text-muted-foreground">Connector types not reported</p>;
  }
  return (
    <ul aria-label={label} className="flex flex-wrap gap-1.5">
      {connectors.map((c) => (
        <li
          key={c.type}
          className="rounded-md bg-muted px-2 py-0.5 text-xs text-foreground"
        >
          <span className="font-medium">{connectorLabel(c.type)}</span>{" "}
          <span>{connectorDetail(c)}</span>
        </li>
      ))}
    </ul>
  );
}

export function CompatibilityBadge({ compatible }: { compatible: boolean | null }) {
  if (compatible === null) return null;
  return compatible ? (
    <span className="rounded-md bg-success/10 px-2 py-0.5 text-xs font-medium text-success">
      Compatible
    </span>
  ) : (
    <span className="rounded-md bg-muted px-2 py-0.5 text-xs font-medium text-muted-foreground">
      Not compatible
    </span>
  );
}

export function PowerUnknownBadge() {
  return (
    <span className="rounded-md bg-warning/10 px-2 py-0.5 text-xs font-medium text-warning">
      Power unknown
    </span>
  );
}

/**
 * The card's connector block when the list is filtered (P7-F18): first the
 * connectors that meet every filter ("Matches your filters · 2 CCS1 ports, up
 * to 200 kW"), then the rest under "Other connectors at this station".
 */
function MatchedConnectors({
  connectors,
  criteria,
}: {
  connectors: readonly StationConnector[];
  criteria: MatchCriteria;
}) {
  if (connectors.length === 0) {
    return <p className="text-xs text-muted-foreground">Connector types not reported</p>;
  }
  const match = matchStation(connectors, criteria);
  return (
    <div className="space-y-2">
      {match.kind === "yes" ? (
        <p data-testid="station-match" className="flex items-start gap-1.5 text-sm">
          <Check aria-hidden className="mt-0.5 size-4 shrink-0 text-success" />
          <span>
            <span className="font-medium">Matches your filters</span>
            <span className="text-muted-foreground"> · </span>
            {matchSummary(match.matching)}
          </span>
        </p>
      ) : match.kind === "maybe" ? (
        <p data-testid="station-match" className="text-sm">
          <span className="font-medium">May match your filters</span>
          <span className="text-muted-foreground"> · </span>
          {matchSummary(match.matching)}
        </p>
      ) : (
        <p data-testid="station-match" className="text-sm text-muted-foreground">
          No single connector here meets every filter.
        </p>
      )}
      {match.other.length > 0 ? (
        <div className="space-y-1">
          <p className="text-xs text-muted-foreground">
            {match.kind === "none" ? "Connectors at this station" : "Other connectors at this station"}
          </p>
          <ConnectorChips
            connectors={match.other}
            label={match.kind === "none" ? "Connectors" : "Other connectors"}
          />
        </div>
      ) : null}
    </div>
  );
}

/**
 * One station in a list. Shows only what the provider gave: connector counts
 * and power fall back to "unknown", and there is no availability badge
 * unless the API sends `live_availability` (always null in Phase 3).
 *
 * With `match` (the Chargers search's filters), the card leads with the
 * connectors that meet them and drops the generic "Compatible" badge, which
 * the match line says more precisely.
 */
export function StationCard({
  station,
  href,
  distanceText = null,
  selected = false,
  onSelect,
  favorite,
  onFavoriteChange,
  match,
}: {
  station: Station;
  href: string;
  /** Pre-formatted distance in the user's units, or null to hide it. */
  distanceText?: string | null;
  selected?: boolean;
  onSelect?: (id: string) => void;
  /** Whether the user starred it. Leave undefined to hide the star (F8). */
  favorite?: boolean;
  onFavoriteChange?: (favorite: boolean) => void;
  /** The search's filters; omit for a plain connector list (Favorites). */
  match?: MatchCriteria;
}) {
  const criteria = match && !isOpenCriteria(match) ? match : null;
  const unknownPower = hasUnknownPower(station);
  const liveAvailability = (station as { live_availability?: unknown }).live_availability;
  const hasLive = liveAvailability !== null && liveAvailability !== undefined;
  // With the match line, "Compatible" says nothing more; "Not compatible" still matters.
  const compatibility = criteria && station.compatible ? null : station.compatible;
  // "Tesla Supercharger · M Street Northeast" over "Washington, DC" (P7-F20).
  // The article keeps the provider's full name as its label.
  const name = splitStationName(station.name);
  const title = name?.title ?? station.name;
  const networkLine = stationNetworkLine(
    name,
    station.network ? networkLabel(station.network) : null,
  );
  return (
    <article
      aria-label={station.name}
      aria-current={selected || undefined}
      data-station-id={station.id}
      onClick={onSelect ? () => onSelect(station.id) : undefined}
      className={cn(
        "space-y-2 rounded-lg border bg-background p-3",
        selected
          ? "border-foreground ring-2 ring-foreground/10"
          : "border-border",
        onSelect && "cursor-pointer",
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 space-y-0.5">
          <h3 className="text-sm font-semibold">
            <Link href={href} className="hover:underline" onClick={(e) => e.stopPropagation()}>
              {title}
            </Link>
          </h3>
          {networkLine ? <p className="text-xs text-muted-foreground">{networkLine}</p> : null}
        </div>
        <div className="flex shrink-0 items-start gap-1">
          {distanceText ? (
            <span className="pt-1.5 text-xs font-medium text-foreground">
              {distanceText}
            </span>
          ) : null}
          {favorite !== undefined ? (
            <FavoriteToggle
              stationId={station.id}
              stationName={station.name}
              favorite={favorite}
              onChange={onFavoriteChange}
            />
          ) : null}
        </div>
      </div>
      {criteria ? (
        <MatchedConnectors connectors={station.connectors} criteria={criteria} />
      ) : (
        <ConnectorChips connectors={station.connectors} />
      )}
      {compatibility !== null || unknownPower || hasLive ? (
        <div className="flex flex-wrap gap-1.5">
          <CompatibilityBadge compatible={compatibility} />
          {unknownPower ? <PowerUnknownBadge /> : null}
          {hasLive ? (
            <span className="rounded-md bg-muted px-2 py-0.5 text-xs font-medium text-foreground">
              Live availability reported
            </span>
          ) : null}
        </div>
      ) : null}
    </article>
  );
}

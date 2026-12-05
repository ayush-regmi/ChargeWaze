import type { ReactNode } from "react";

import { DataAttribution } from "@/components/map/attribution";
import { LocalTime } from "@/components/garage/local-time";
import { networkLabel } from "@/lib/networks";
import { splitStationName } from "@/lib/station-name";
import {
  accessLabel,
  addressLines,
  connectorLabel,
  directionsLinks,
  formatKw,
  statusLabel,
  type Station,
} from "@/lib/stations";

import { CompatibilityBadge, PowerUnknownBadge } from "./station-card";

const NOT_REPORTED = "Not reported";

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="grid grid-cols-[9rem_1fr] gap-3 py-2 text-sm">
      <dt className="text-muted-foreground">{label}</dt>
      <dd>{children}</dd>
    </div>
  );
}

/**
 * Station detail (phase3_plan F6): connectors, operator/network, address,
 * access, status and freshness. Missing values read "Not reported"; nothing
 * is derived or guessed (PRD §7). `directions` is the map with the drive
 * there (P7-F18), shown above the open-in-maps links.
 */
export function StationDetail({
  station,
  directions,
}: {
  station: Station;
  directions?: ReactNode;
}) {
  const address = addressLines(station);
  const links = directionsLinks(station.location);
  // The heading leads with the charger and its site; the provider's full name
  // stays in the details below when it differs (P7-F20).
  const name = splitStationName(station.name);
  const title = name?.title ?? station.name;
  const place = name?.place ?? null;
  return (
    <article aria-labelledby="station-title" className="space-y-6">
      <header className="space-y-2">
        <h1 id="station-title" className="text-2xl font-semibold tracking-tight">
          {title}
        </h1>
        {place ? <p className="text-sm text-muted-foreground">{place}</p> : null}
        <div className="flex flex-wrap gap-1.5">
          <CompatibilityBadge compatible={station.compatible} />
          {station.max_power_kw === null ? <PowerUnknownBadge /> : null}
        </div>
      </header>

      {station.is_stale ? (
        <p
          role="status"
          className="rounded-md bg-warning/10 px-3 py-2 text-sm text-warning"
        >
          This information may be out of date: the station provider couldn&apos;t be reached, so
          this is the last copy ChargeWaze saved.
        </p>
      ) : null}

      <section aria-labelledby="directions-title" className="space-y-3">
        <h2 id="directions-title" className="text-sm font-medium">
          Directions
        </h2>
        {directions}
        <div className="flex flex-wrap gap-3 text-sm">
          <a
            href={links.google}
            target="_blank"
            rel="noopener noreferrer"
            className="font-medium link"
          >
            Open in Google Maps
          </a>
          <a
            href={links.apple}
            target="_blank"
            rel="noopener noreferrer"
            className="font-medium link"
          >
            Open in Apple Maps
          </a>
        </div>
      </section>

      <section aria-labelledby="connectors-title" className="space-y-2">
        <h2 id="connectors-title" className="text-sm font-medium">
          Connectors
        </h2>
        {station.connectors.length === 0 ? (
          <p className="text-sm text-muted-foreground">Connector types not reported.</p>
        ) : (
          <table className="w-full text-left text-sm">
            <thead className="text-xs text-muted-foreground">
              <tr>
                <th scope="col" className="py-1 font-medium">
                  Type
                </th>
                <th scope="col" className="py-1 font-medium">
                  Count
                </th>
                <th scope="col" className="py-1 font-medium">
                  Power
                </th>
              </tr>
            </thead>
            <tbody>
              {station.connectors.map((c) => (
                <tr key={c.type} className="border-t border-border">
                  <td className="py-1.5">{connectorLabel(c.type)}</td>
                  <td className="py-1.5">{c.count ?? "Unknown"}</td>
                  <td className="py-1.5">{formatKw(c.power_kw) ?? "Unknown"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>

      <dl className="divide-y divide-border">
        {title !== station.name ? <Row label="Listed as">{station.name}</Row> : null}
        <Row label="Network">{station.network ? networkLabel(station.network) : NOT_REPORTED}</Row>
        <Row label="Operator">{station.operator ?? NOT_REPORTED}</Row>
        <Row label="Address">
          {address.length > 0 ? (
            <address className="not-italic">
              {address.map((line) => (
                <span key={line} className="block">
                  {line}
                </span>
              ))}
            </address>
          ) : (
            NOT_REPORTED
          )}
        </Row>
        <Row label="Access">
          {accessLabel(station.access)}
          {station.restricted_access ? " (restricted)" : null}
          {station.access_detail ? (
            <span className="block text-xs text-muted-foreground">{station.access_detail}</span>
          ) : null}
        </Row>
        <Row label="Status">{statusLabel(station.status)}</Row>
        <Row label="Pricing">{station.pricing_text ?? NOT_REPORTED}</Row>
        <Row label="Live availability">Not reported by the provider</Row>
        <Row label="Provider updated">
          {station.source_updated_at ? <LocalTime iso={station.source_updated_at} /> : NOT_REPORTED}
        </Row>
        <Row label="Fetched">
          <LocalTime iso={station.fetched_at} />
        </Row>
      </dl>


      <DataAttribution />
    </article>
  );
}

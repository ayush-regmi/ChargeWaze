/**
 * A station's name, split for display (P7-F17; shared with the Chargers
 * cards and station page since P7-F20). AFDC names some stations
 * "New Castle, DE - New Castle Avenue - Tesla Supercharger", which repeats the
 * place and wraps badly; the app leads with the charger and its site
 * ("Tesla Supercharger · New Castle Avenue") and puts the place on the line
 * below. Keep `raw` reachable wherever the title replaces it.
 *
 * Names vary by network, so this only splits names that clearly follow that
 * pattern: " - " separated parts with a "City, ST" first part or a known
 * charger brand last. Anything else ("Walmart 2233 (Frederick, MD)",
 * "AMPCAP RR L3 - 2") is shown exactly as the provider wrote it.
 */

export type StationNameParts = {
  /** The line to lead with. */
  title: string;
  /** "New Castle, DE" when the name started with one, else null. */
  place: string | null;
  /** The provider's name, unchanged. */
  raw: string;
};

/** "New Castle, DE", "Mechanicsburg, PA", "Toronto, ON". */
const CITY_STATE = /^[^,]+,\s*[A-Z]{2}$/;

/** Brands that read well as the lead ("Tesla Supercharger", "Electrify America"). */
const BRAND =
  /\b(supercharger|electrify america|electrify canada|evgo|ionna|rivian adventure network|mercedes-benz high-power charging)\b/i;

export function splitStationName(name: string | null | undefined): StationNameParts | null {
  const raw = name?.trim();
  if (!raw) return null;
  const parts = raw
    .split(/\s+-\s+/)
    .map((p) => p.trim())
    .filter(Boolean);
  if (parts.length < 2) return { title: raw, place: null, raw };

  const place = CITY_STATE.test(parts[0]) ? parts[0] : null;
  const rest = place ? parts.slice(1) : parts;
  const last = rest[rest.length - 1];
  const brand = BRAND.test(last) ? last : null;

  if (brand) {
    const site = rest.slice(0, -1);
    return { title: [brand, ...site].join(" · "), place, raw };
  }
  if (place && rest.length > 0) return { title: rest.join(" · "), place, raw };
  return { title: raw, place: null, raw };
}

/**
 * The line under a stop's name: "New Castle, DE · NACS · 250 kW". The
 * network is left out when the name already says it ("Tesla Supercharger"
 * on a Tesla station).
 */
export function stationDetailLine(
  parts: StationNameParts | null,
  details: { network: string | null; connector: string | null; powerKw: number | null },
): string {
  const title = parts?.title.toLowerCase() ?? "";
  const network =
    details.network && !title.includes(details.network.toLowerCase()) ? details.network : null;
  return [
    parts?.place ?? null,
    network,
    details.connector,
    details.powerKw !== null ? `${details.powerKw} kW` : null,
  ]
    .filter(Boolean)
    .join(" · ");
}

/**
 * The line under a station's name on the Chargers cards and station page:
 * "Washington, DC · ChargePoint Network". `network` is the display label
 * (`networkLabel`); it is left out when the title already names it ("Tesla
 * Supercharger"), and reads "Network not reported" when the provider gave none.
 */
export function stationNetworkLine(
  parts: StationNameParts | null,
  network: string | null,
): string {
  const title = parts?.title.toLowerCase() ?? "";
  const networkText =
    network === null
      ? "Network not reported"
      : title.includes(network.toLowerCase())
        ? null
        : network;
  return [parts?.place ?? null, networkText].filter(Boolean).join(" · ");
}

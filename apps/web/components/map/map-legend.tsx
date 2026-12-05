import { cn } from "@/lib/utils";

import type { MapPoint, MapStation } from "./types";

type Palette = {
  text: string;
  halo: string;
  route: string;
  station: string;
  incompatible: string;
  available: string;
  live: string;
};

export type LegendItem = {
  key: "station" | "incompatible" | "available" | "stop" | "center";
  label: string;
  color: string;
  /** The centre marker is drawn larger in the map; the swatch says so too. */
  large?: boolean;
};

/**
 * What the map's colour key lists: only the kinds of marker actually drawn,
 * in a stable order. `availabilityNote` is true when chargers are drawn and
 * none has a reported availability, so the key can say why no pin is green.
 */
export function legendItems(
  {
    stations,
    center,
    centerTone,
    centerLabel,
  }: {
    stations: readonly MapStation[];
    center: MapPoint | null | undefined;
    centerTone: "default" | "live";
    centerLabel?: string;
  },
  palette: Palette,
): { items: LegendItem[]; availabilityNote: boolean } {
  const plain = stations.filter((s) => s.kind !== "stop");
  const items: LegendItem[] = [];
  if (center) {
    items.push({
      key: "center",
      label: centerLabel ?? (centerTone === "live" ? "My location" : "Search point"),
      color: centerTone === "live" ? palette.live : palette.text,
      large: true,
    });
  }
  if (plain.some((s) => s.available !== true && s.compatible !== false)) {
    items.push({ key: "station", label: "Charger", color: palette.station });
  }
  if (plain.some((s) => s.available !== true && s.compatible === false)) {
    items.push({ key: "incompatible", label: "Not compatible", color: palette.incompatible });
  }
  if (plain.some((s) => s.available === true)) {
    items.push({ key: "available", label: "Available now", color: palette.available });
  }
  if (stations.some((s) => s.kind === "stop")) {
    items.push({ key: "stop", label: "Charging stop", color: palette.route });
  }
  const availabilityNote =
    plain.length > 0 && plain.every((s) => s.available === null || s.available === undefined);
  return { items, availabilityNote };
}

/**
 * The colour key drawn over the top-left of the map (P7-F18). Hidden from
 * screen readers: the list beside the map carries the same information.
 */
export function MapLegend({
  items,
  availabilityNote,
  halo,
  className,
}: {
  items: readonly LegendItem[];
  availabilityNote: boolean;
  halo: string;
  className?: string;
}) {
  if (items.length === 0) return null;
  return (
    <div
      aria-hidden="true"
      data-testid="map-legend"
      className={cn(
        "pointer-events-none absolute left-2 top-2 max-w-[calc(100%-4rem)] rounded-md border border-border bg-background/90 px-2 py-1.5 text-[11px] leading-4 text-foreground shadow-sm backdrop-blur-sm",
        className,
      )}
    >
      <ul className="flex flex-wrap gap-x-3 gap-y-0.5">
        {items.map((item) => (
          <li key={item.key} className="flex items-center gap-1.5">
            <span
              className={cn("inline-block shrink-0 rounded-full", item.large ? "size-3" : "size-2.5")}
              style={{ backgroundColor: item.color, boxShadow: `0 0 0 1.5px ${halo}` }}
            />
            {item.label}
          </li>
        ))}
      </ul>
      {availabilityNote ? (
        <p className="mt-0.5 text-muted-foreground">Live availability isn&apos;t reported</p>
      ) : null}
    </div>
  );
}

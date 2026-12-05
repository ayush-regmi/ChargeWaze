import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

/**
 * List-beside-map layout for the Planner and Charging pages (Phase 7).
 *
 * From `lg` up: two columns. The list scrolls with the page, and the map
 * sticks to the viewport and fills its height, so there's no blank space
 * under the map however long the list is. Below `lg`: the map sits on top,
 * most of a phone screen tall (`MOBILE_MAP_HEIGHT`), and the list follows.
 *
 * Pass the map (usually `<LazyMapView className="h-full" … />`) as `map` and
 * the list as children. Don't put the map in a box with its own height; the
 * pane sizes it.
 */
/**
 * Map height below `lg`, for every page map (P7-F18): 60% of the small
 * viewport on a phone (about 400–480 px), never under 20rem, 30rem from `sm`.
 * A page that places a map outside `MapPane` adds this to its box, then sets
 * its own `lg:` height.
 */
export const MOBILE_MAP_HEIGHT = "h-[60svh] min-h-80 sm:h-[30rem]";

export function MapPane({
  map,
  children,
  mapSide = "right",
  className,
}: {
  map: ReactNode;
  children: ReactNode;
  mapSide?: "left" | "right";
  className?: string;
}) {
  return (
    <div
      data-testid="map-pane"
      className={cn(
        "grid gap-4 lg:items-start lg:gap-6",
        mapSide === "right"
          ? "lg:grid-cols-[minmax(0,1fr)_minmax(0,1.25fr)]"
          : "lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]",
        className,
      )}
    >
      <div className={cn("order-2 min-w-0", mapSide === "right" ? "lg:order-1" : "lg:order-2")}>
        {children}
      </div>
      <div
        data-testid="map-pane-map"
        className={cn(
          "order-1 min-w-0 lg:sticky lg:top-6 lg:h-[calc(100dvh-3rem)]",
          MOBILE_MAP_HEIGHT,
          mapSide === "right" ? "lg:order-2" : "lg:order-1",
        )}
      >
        {map}
      </div>
    </div>
  );
}

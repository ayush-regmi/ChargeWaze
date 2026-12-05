import { act, render, screen } from "@testing-library/react";
import { Activity } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// A stand-in for mapbox-gl's Map: records what the component asks of it.
type Camera = { center: [number, number]; zoom: number };

const { FakeMap, maps } = vi.hoisted(() => {
  class FakeMap {
    options: { center: [number, number]; zoom: number };
    camera: Camera;
    removed = false;
    fitBounds = vi.fn((bounds: [[number, number], [number, number]]) => {
      const [[x0, y0], [x1, y1]] = bounds;
      this.camera = { center: [(x0 + x1) / 2, (y0 + y1) / 2], zoom: 12 };
    });
    easeTo = vi.fn((o: { center: [number, number]; zoom: number }) => {
      this.camera = { center: o.center, zoom: o.zoom };
    });
    private onLoad: (() => void) | null = null;

    constructor(options: { center: [number, number]; zoom: number }) {
      this.options = options;
      this.camera = { center: options.center, zoom: options.zoom };
      maps.push(this);
    }
    on(event: string, a: unknown) {
      if (event === "load" && typeof a === "function")
        this.onLoad = a as () => void;
    }
    load() {
      this.onLoad?.();
    }
    addControl() {}
    addSource() {}
    addLayer() {}
    getLayer() {
      return true;
    }
    getSource() {
      return { setData() {} };
    }
    setPaintProperty() {}
    setConfigProperty() {}
    getCanvas() {
      return { style: {} };
    }
    queryRenderedFeatures() {
      return [];
    }
    isMoving() {
      return false;
    }
    getCenter() {
      return { lng: this.camera.center[0], lat: this.camera.center[1] };
    }
    getZoom() {
      return this.camera.zoom;
    }
    remove() {
      this.removed = true;
    }
  }

  const maps: InstanceType<typeof FakeMap>[] = [];
  return { FakeMap, maps };
});

vi.mock("mapbox-gl", () => ({
  default: { Map: FakeMap, NavigationControl: class {} },
}));
vi.mock("mapbox-gl/dist/mapbox-gl.css", () => ({}));

import { DEFAULT_CAMERA, MapView } from "@/components/map/map-view";

const stations = [
  { id: "a", location: { lat: 38.9, lon: -77.03 }, compatible: true },
  { id: "b", location: { lat: 38.91, lon: -77.05 }, compatible: false },
];
const center = { lat: 38.905, lon: -77.04 };

function Page({ mode }: { mode: "visible" | "hidden" }) {
  return (
    <Activity mode={mode}>
      <MapView stations={stations} center={center} label="Chargers map" />
    </Activity>
  );
}

beforeEach(() => {
  maps.length = 0;
  vi.stubEnv("NEXT_PUBLIC_MAPBOX_PUBLIC_TOKEN", "pk.test");
});
afterEach(() => {
  vi.unstubAllEnvs();
});

describe("MapView camera across Back/Forward (P7-F18)", () => {
  it("fits the stations on first load", () => {
    render(<Page mode="visible" />);
    expect(maps).toHaveLength(1);
    expect(maps[0].options).toMatchObject(DEFAULT_CAMERA);
    act(() => maps[0].load());
    expect(maps[0].fitBounds).toHaveBeenCalledTimes(1);
  });

  it("comes back to the same view, not the whole US, after React hides and shows the page", () => {
    const { rerender } = render(<Page mode="visible" />);
    act(() => maps[0].load());
    const fitted = maps[0].camera;
    expect(fitted).not.toEqual(DEFAULT_CAMERA);

    // Navigating to a station page: Next keeps this page in a hidden
    // <Activity>, which runs the map effect's cleanup.
    rerender(<Page mode="hidden" />);
    expect(maps[0].removed).toBe(true);

    // Back: the effect runs again and builds a new map.
    rerender(<Page mode="visible" />);
    expect(maps).toHaveLength(2);
    expect(maps[1].options).toMatchObject({
      center: fitted.center,
      zoom: fitted.zoom,
    });
    act(() => maps[1].load());
    // Same data, so no refit is needed; and the start view is already right.
    expect(maps[1].camera).toEqual(fitted);
  });

  it("keeps where the user panned to", () => {
    const { rerender } = render(<Page mode="visible" />);
    act(() => maps[0].load());
    maps[0].camera = { center: [-77.1, 38.8], zoom: 15 };
    rerender(<Page mode="hidden" />);
    rerender(<Page mode="visible" />);
    expect(maps[1].options).toMatchObject({ center: [-77.1, 38.8], zoom: 15 });
  });

  it("refits when it was hidden before the first fit", () => {
    const { rerender } = render(<Page mode="visible" />);
    // Hidden before the style loaded: nothing was fitted yet.
    rerender(<Page mode="hidden" />);
    rerender(<Page mode="visible" />);
    expect(maps[1].options).toMatchObject(DEFAULT_CAMERA);
    act(() => maps[1].load());
    expect(maps[1].fitBounds).toHaveBeenCalledTimes(1);
  });

  it("draws a colour key for what is on the map", () => {
    render(<Page mode="visible" />);
    const legend = screen.getByTestId("map-legend");
    expect(legend).toHaveTextContent("Search point");
    expect(legend).toHaveTextContent("Charger");
    expect(legend).toHaveTextContent("Not compatible");
    expect(legend).toHaveTextContent("Live availability isn't reported");
    expect(legend).not.toHaveTextContent("Available now");
  });
});

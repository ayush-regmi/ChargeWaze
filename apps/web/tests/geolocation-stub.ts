import { vi } from "vitest";

/**
 * Fakes the browser's Permissions and Geolocation APIs for one test. `state`
 * is what `permissions.query({ name: "geolocation" })` reports; `null` means
 * the browser has no Permissions API. Returns the `getCurrentPosition` spy.
 */
export function stubGeolocation(
  state: PermissionState | null,
  coords: { latitude: number; longitude: number } = { latitude: 39.414_321, longitude: -77.410_987 },
) {
  const getCurrentPosition = vi.fn((ok: PositionCallback) =>
    ok({ coords } as GeolocationPosition),
  );
  Object.defineProperty(navigator, "geolocation", {
    configurable: true,
    value: { getCurrentPosition },
  });
  Object.defineProperty(navigator, "permissions", {
    configurable: true,
    value: state === null ? undefined : { query: vi.fn().mockResolvedValue({ state }) },
  });
  return getCurrentPosition;
}

/** Removes the fakes again (jsdom has neither API by default). */
export function clearGeolocationStub() {
  Object.defineProperty(navigator, "geolocation", { configurable: true, value: undefined });
  Object.defineProperty(navigator, "permissions", { configurable: true, value: undefined });
}

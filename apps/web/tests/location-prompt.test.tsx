import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { LOCATION_HINT_STORAGE_KEY } from "@/components/places/location-permission";
import { UseMyLocation } from "@/components/places/use-my-location";

import { clearGeolocationStub, stubGeolocation } from "./geolocation-stub";

afterEach(() => {
  clearGeolocationStub();
  window.localStorage.clear();
});

/** Lets the permission query's promise settle. */
const settle = () => act(() => new Promise((r) => setTimeout(r, 0)));

async function renderButton(onLocate = vi.fn()) {
  const view = render(<UseMyLocation onLocate={onLocate} />);
  await settle();
  return { ...view, onLocate };
}

const hint = () => screen.queryByRole("region", { name: "Location access" });

describe("UseMyLocation location ask (P7-F19)", () => {
  it("explains and offers Allow location when the browser hasn't asked yet", async () => {
    const getCurrentPosition = stubGeolocation("prompt");
    const { onLocate } = await renderButton();
    expect(hint()).toHaveAttribute("data-hint", "ask");
    expect(hint()).toHaveTextContent("Use your location?");
    expect(screen.queryByRole("button", { name: "Use my location" })).not.toBeInTheDocument();
    // Nothing asks on load: only the button opens the browser's prompt.
    expect(getCurrentPosition).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole("button", { name: "Allow location" }));
    expect(getCurrentPosition).toHaveBeenCalledTimes(1);
    expect(onLocate).toHaveBeenCalledWith({ lat: 39.414, lon: -77.411 });
    // It worked once: no more asking in this browser.
    expect(hint()).not.toBeInTheDocument();
    expect(window.localStorage.getItem(LOCATION_HINT_STORAGE_KEY)).toBe("prompt");
  });

  it("remembers Not now in this browser", async () => {
    stubGeolocation("prompt");
    const { unmount } = await renderButton();
    fireEvent.click(screen.getByRole("button", { name: "Not now" }));
    expect(hint()).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Use my location" })).toBeInTheDocument();
    unmount();

    await renderButton();
    expect(hint()).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Use my location" })).toBeInTheDocument();
  });

  it("explains how to re-enable a blocked location, once", async () => {
    stubGeolocation("denied");
    const { unmount } = await renderButton();
    expect(hint()).toHaveAttribute("data-hint", "blocked");
    expect(hint()).toHaveTextContent(/site settings/);
    fireEvent.click(screen.getByRole("button", { name: "Got it" }));
    expect(hint()).not.toBeInTheDocument();
    expect(window.localStorage.getItem(LOCATION_HINT_STORAGE_KEY)).toBe("denied");
    unmount();

    await renderButton();
    expect(hint()).not.toBeInTheDocument();
  });

  it("shows the blocked help after an earlier Not now", async () => {
    window.localStorage.setItem(LOCATION_HINT_STORAGE_KEY, "prompt");
    stubGeolocation("denied");
    await renderButton();
    expect(hint()).toHaveAttribute("data-hint", "blocked");
  });

  it("switches to the blocked help when the user refuses the browser prompt", async () => {
    stubGeolocation("prompt");
    const denied = { code: 1, PERMISSION_DENIED: 1 } as GeolocationPositionError;
    Object.defineProperty(navigator, "geolocation", {
      configurable: true,
      value: { getCurrentPosition: vi.fn((_ok: PositionCallback, err: PositionErrorCallback) => err(denied)) },
    });
    const { onLocate } = await renderButton();
    fireEvent.click(screen.getByRole("button", { name: "Allow location" }));
    expect(onLocate).not.toHaveBeenCalled();
    expect(hint()).toHaveAttribute("data-hint", "blocked");
  });

  it("never alternates cards after a refusal the Permissions API doesn't report", async () => {
    // Codex on #115: the API keeps saying "prompt" after the user refused.
    stubGeolocation("prompt");
    const denied = { code: 1, PERMISSION_DENIED: 1 } as GeolocationPositionError;
    Object.defineProperty(navigator, "geolocation", {
      configurable: true,
      value: { getCurrentPosition: vi.fn((_ok: PositionCallback, err: PositionErrorCallback) => err(denied)) },
    });
    const { unmount } = await renderButton();
    fireEvent.click(screen.getByRole("button", { name: "Allow location" }));
    expect(hint()).toHaveAttribute("data-hint", "blocked");

    fireEvent.click(screen.getByRole("button", { name: "Got it" }));
    // Neither card comes back: not the ask, not the blocked help.
    expect(hint()).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Not now" })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Use my location" })).toBeInTheDocument();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    // Keyed to what the browser reported, so the next visit stays quiet too.
    expect(window.localStorage.getItem(LOCATION_HINT_STORAGE_KEY)).toBe("prompt");
    unmount();
    await renderButton();
    expect(hint()).not.toBeInTheDocument();
  });

  it("says so in the ask when the position can't be read", async () => {
    stubGeolocation("prompt");
    const timeout = { code: 3, PERMISSION_DENIED: 1, TIMEOUT: 3 } as GeolocationPositionError;
    Object.defineProperty(navigator, "geolocation", {
      configurable: true,
      value: { getCurrentPosition: vi.fn((_ok: PositionCallback, err: PositionErrorCallback) => err(timeout)) },
    });
    const { onLocate } = await renderButton();
    fireEvent.click(screen.getByRole("button", { name: "Allow location" }));
    expect(onLocate).not.toHaveBeenCalled();
    expect(hint()).toHaveAttribute("data-hint", "ask");
    expect(screen.getByRole("alert")).toHaveTextContent(
      "Couldn't get your location. Search for a place instead.",
    );
    expect(screen.getByRole("button", { name: "Allow location" })).toBeEnabled();
  });

  it("shows just the button once location is allowed", async () => {
    stubGeolocation("granted");
    await renderButton();
    expect(hint()).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Use my location" })).toBeInTheDocument();
  });

  it("falls back to the button where the browser has no Permissions API", async () => {
    stubGeolocation(null);
    await renderButton();
    expect(hint()).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Use my location" })).toBeInTheDocument();
  });

  it("follows permission changes, e.g. allowed in site settings", async () => {
    const listeners = new Set<() => void>();
    const status = {
      state: "prompt" as PermissionState,
      addEventListener: (_: string, fn: () => void) => listeners.add(fn),
      removeEventListener: (_: string, fn: () => void) => listeners.delete(fn),
    };
    stubGeolocation("prompt");
    Object.defineProperty(navigator, "permissions", {
      configurable: true,
      value: { query: vi.fn().mockResolvedValue(status) },
    });
    const { unmount } = await renderButton();
    expect(hint()).toBeInTheDocument();

    status.state = "granted";
    act(() => listeners.forEach((fn) => fn()));
    expect(hint()).not.toBeInTheDocument();
    unmount();
    expect(listeners.size).toBe(0);
  });

  it("still works when storage is unavailable", async () => {
    stubGeolocation("prompt");
    const getItem = vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new Error("blocked");
    });
    const setItem = vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("blocked");
    });
    await renderButton();
    expect(hint()).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Not now" }));
    expect(hint()).not.toBeInTheDocument();
    getItem.mockRestore();
    setItem.mockRestore();
  });
});

import { StrictMode } from "react";
import { fireEvent, render, renderHook, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { roundBrowserPoint, useAutoLocate } from "@/components/places/browser-location";
import { UseMyLocation } from "@/components/places/use-my-location";

import { clearGeolocationStub, stubGeolocation } from "./geolocation-stub";

afterEach(clearGeolocationStub);

/** Lets the permission query's promise settle. */
const settle = () => new Promise((r) => setTimeout(r, 0));

describe("roundBrowserPoint", () => {
  it("keeps 3 decimals (about 100 m)", () => {
    expect(roundBrowserPoint(39.414_321, -77.410_987)).toEqual({ lat: 39.414, lon: -77.411 });
  });
});

describe("useAutoLocate", () => {
  it("uses the location when the user already allowed it, rounded", async () => {
    stubGeolocation("granted");
    const onLocate = vi.fn();
    renderHook(() => useAutoLocate(onLocate, true));
    await waitFor(() => expect(onLocate).toHaveBeenCalledWith({ lat: 39.414, lon: -77.411 }));
    expect(onLocate).toHaveBeenCalledTimes(1);
  });

  it.each(["prompt", "denied"] as const)(
    "never asks for permission itself (%s)",
    async (state) => {
      const getCurrentPosition = stubGeolocation(state);
      const onLocate = vi.fn();
      renderHook(() => useAutoLocate(onLocate, true));
      await settle();
      expect(getCurrentPosition).not.toHaveBeenCalled();
      expect(onLocate).not.toHaveBeenCalled();
    },
  );

  it("does nothing without the Permissions API", async () => {
    const getCurrentPosition = stubGeolocation(null);
    renderHook(() => useAutoLocate(vi.fn(), true));
    await settle();
    expect(getCurrentPosition).not.toHaveBeenCalled();
  });

  it("does nothing while disabled, then tries once when enabled", async () => {
    const getCurrentPosition = stubGeolocation("granted");
    const onLocate = vi.fn();
    const { rerender } = renderHook(({ on }) => useAutoLocate(onLocate, on), {
      initialProps: { on: false },
    });
    await settle();
    expect(getCurrentPosition).not.toHaveBeenCalled();

    rerender({ on: true });
    await waitFor(() => expect(onLocate).toHaveBeenCalledTimes(1));
    rerender({ on: false });
    rerender({ on: true });
    await settle();
    expect(onLocate).toHaveBeenCalledTimes(1);
  });

  it("still locates once under StrictMode's double effects", async () => {
    stubGeolocation("granted");
    const onLocate = vi.fn();
    renderHook(() => useAutoLocate(onLocate, true), { wrapper: StrictMode });
    await waitFor(() => expect(onLocate).toHaveBeenCalled());
    expect(onLocate).toHaveBeenCalledTimes(1);
  });
});

describe("UseMyLocation", () => {
  it("rounds the position it hands over", () => {
    stubGeolocation("prompt");
    const onLocate = vi.fn();
    render(<UseMyLocation onLocate={onLocate} />);
    fireEvent.click(screen.getByRole("button", { name: "Use my location" }));
    expect(onLocate).toHaveBeenCalledWith({ lat: 39.414, lon: -77.411 });
  });
});

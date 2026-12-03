import { beforeEach, describe, expect, it, vi } from "vitest";

import { updatePreferences } from "@/app/(app)/profile/actions";
import {
  disconnectVehicle,
  setPrimaryVehicle,
  startVehicleConnect,
  updateVehicleSpecs,
  type SpecsUpdateBody,
} from "@/app/(app)/garage/actions";
import type { PreferencesBody } from "@/components/profile/preferences";
import { setStationFavorite } from "@/components/stations/favorite-actions";

import { demoReadOnlyResponse } from "./demo-read-only-fixture";

/**
 * The write actions without a test file of their own: each shows the API's
 * message for the demo's read-only 403 (ADR 0012) instead of its generic error.
 */

const api = { POST: vi.fn(), PUT: vi.fn(), PATCH: vi.fn(), DELETE: vi.fn() };
vi.mock("@/lib/session-api", () => ({ requireSessionApi: async () => api }));
vi.mock("@/lib/api", () => ({ createApi: () => api }));
vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({
    auth: { getSession: async () => ({ data: { session: { access_token: "t" } } }) },
  }),
}));
const revalidatePath = vi.fn();
vi.mock("next/cache", () => ({ revalidatePath: (p: string) => revalidatePath(p) }));
const redirect = vi.fn((to: string) => {
  throw new Error(`REDIRECT ${to}`);
});
vi.mock("next/navigation", () => ({ redirect: (to: string) => redirect(to) }));

const ID = "0b6c1f7e-2d3a-4c5b-8e9f-0a1b2c3d4e5f";
const DEMO = { error: "The public demo is read-only. You can still plan trips." };

describe("write actions for the read-only demo account", () => {
  beforeEach(() => {
    for (const fn of Object.values(api)) fn.mockReset().mockResolvedValue(demoReadOnlyResponse());
    revalidatePath.mockReset();
    redirect.mockClear();
  });

  it("sends Smartcar Connect back to the Garage with the demo flag", async () => {
    await expect(startVehicleConnect()).rejects.toThrow(
      "REDIRECT /garage?connect=demo_read_only",
    );
  });

  it("keeps the generic connect flag for other failures", async () => {
    api.POST.mockResolvedValue({ response: { status: 502 }, error: undefined });
    await expect(startVehicleConnect()).rejects.toThrow("REDIRECT /garage?connect=error");
  });

  it("explains a refused disconnect", async () => {
    expect(await disconnectVehicle(ID)).toEqual(DEMO);
    expect(redirect).not.toHaveBeenCalled();
  });

  it("explains a refused primary vehicle", async () => {
    expect(await setPrimaryVehicle(ID)).toEqual(DEMO);
  });

  it("explains refused specs", async () => {
    expect(await updateVehicleSpecs(ID, {} as SpecsUpdateBody)).toEqual(DEMO);
  });

  it("explains refused preferences", async () => {
    expect(await updatePreferences({} as PreferencesBody)).toEqual(DEMO);
  });

  it.each([true, false])("explains a refused favorite (favorite=%s)", async (favorite) => {
    expect(await setStationFavorite(ID, favorite)).toEqual(DEMO);
  });

  it("revalidates nothing", async () => {
    await disconnectVehicle(ID);
    await setPrimaryVehicle(ID);
    await updateVehicleSpecs(ID, {} as SpecsUpdateBody);
    await updatePreferences({} as PreferencesBody);
    expect(revalidatePath).not.toHaveBeenCalled();
  });
});

"use server";

import { revalidatePath } from "next/cache";

import { displayNameError } from "@/components/profile/display-name";
import type { Preferences, PreferencesBody } from "@/components/profile/preferences";
import { demoReadOnlyMessage } from "@/lib/demo-read-only";
import { requireSessionApi } from "@/lib/session-api";

export type UpdatePreferencesResult = { preferences: Preferences } | { error: string };

/**
 * Save the Profile preferences (`PATCH /api/v1/me/preferences`, api §3.1a).
 * The form has already validated `body` with the same rules, so a 422 here
 * means the two drifted and the message stays generic. On success the
 * Profile and Dashboard are revalidated so they render with the new units.
 */
export async function updatePreferences(
  body: PreferencesBody,
): Promise<UpdatePreferencesResult> {
  const api = await requireSessionApi("/profile");
  let status = 0;
  let preferences: Preferences | undefined;
  let errorBody: unknown;
  try {
    const { data, error, response } = await api.PATCH("/api/v1/me/preferences", {
      body: {
        units: body.units,
        reserve_soc: body.reserve_soc,
        preferred_charge_to: body.preferred_charge_to,
        max_detour_minutes: body.max_detour_minutes,
        preferred_networks: body.preferred_networks,
      },
    });
    status = response.status;
    preferences = data;
    errorBody = error;
  } catch {
    status = 0;
  }
  if (status !== 200 || !preferences) {
    return {
      error:
        demoReadOnlyMessage(status, errorBody) ??
        (status === 422
          ? "Some values weren't accepted. Check them and try again."
          : "Couldn't save your preferences. Please try again."),
    };
  }
  revalidatePath("/profile");
  revalidatePath("/dashboard");
  return { preferences };
}

export type UpdateDisplayNameResult = { displayName: string } | { error: string };

/**
 * Save the display name (`PATCH /api/v1/me`, api §3.1e). The form checks the
 * same rule first (`displayNameError`), so a 422 here means the two drifted.
 * The demo account gets the API's read-only message.
 */
export async function updateDisplayName(name: string): Promise<UpdateDisplayNameResult> {
  const problem = displayNameError(name);
  if (problem) return { error: problem };
  const api = await requireSessionApi("/profile");
  let status = 0;
  let displayName: string | null | undefined;
  let errorBody: unknown;
  try {
    const { data, error, response } = await api.PATCH("/api/v1/me", {
      body: { display_name: name.trim() },
    });
    status = response.status;
    displayName = data?.display_name;
    errorBody = error;
  } catch {
    status = 0;
  }
  if (status !== 200 || !displayName) {
    return {
      error:
        demoReadOnlyMessage(status, errorBody) ??
        (status === 422
          ? "That name wasn't accepted. Check it and try again."
          : "Couldn't save your name. Please try again."),
    };
  }
  revalidatePath("/profile");
  return { displayName };
}

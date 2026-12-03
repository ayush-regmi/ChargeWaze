"use server";

import { cookies } from "next/headers";

import { parseTheme, THEME_COOKIE, THEME_COOKIE_MAX_AGE, type Theme } from "./theme";

/**
 * Saves the theme choice in a cookie (ADR 0014). Only a cookie: no API call,
 * so it works for the read-only demo account and for signed-out pages.
 * Unknown values fall back to the default. Not `httpOnly`: the inline theme
 * script in the root layout reads it before first paint. It holds only
 * "light", "dark" or "system".
 */
export async function setThemeAction(theme: Theme): Promise<void> {
  const store = await cookies();
  store.set(THEME_COOKIE, parseTheme(theme), {
    path: "/",
    maxAge: THEME_COOKIE_MAX_AGE,
    sameSite: "lax",
    httpOnly: false,
    secure: process.env.NODE_ENV === "production",
  });
}

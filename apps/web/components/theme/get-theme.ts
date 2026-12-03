import { cookies } from "next/headers";

import { parseTheme, THEME_COOKIE, type Theme } from "./theme";

/** The visitor's theme choice from the cookie (light when unset). Server only. */
export async function getTheme(): Promise<Theme> {
  const store = await cookies();
  return parseTheme(store.get(THEME_COOKIE)?.value);
}

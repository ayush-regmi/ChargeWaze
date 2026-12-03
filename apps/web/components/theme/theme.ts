/**
 * App theme (ADR 0014). Light is the default for everyone, signed in or not.
 * The choice lives in a browser cookie, so it needs no database write and
 * works for the read-only demo account.
 *
 * The root layout can't read the cookie on the server: with
 * `cacheComponents` the layout is part of every route's static shell, and
 * `cookies()` there would make every route blocking. Instead a small inline
 * <head> script (THEME_SCRIPT) reads the cookie and sets the `dark` class on
 * <html> before first paint, so there's no flash. Server components that need
 * the choice (the Profile picker) read it with `getTheme()`.
 */
export const THEMES = ["light", "dark", "system"] as const;
export type Theme = (typeof THEMES)[number];

export const DEFAULT_THEME: Theme = "light";
export const THEME_COOKIE = "cw-theme";
/** One year. */
export const THEME_COOKIE_MAX_AGE = 60 * 60 * 24 * 365;

/** The stored choice, or the default for a missing or unknown value. */
export function parseTheme(value: string | null | undefined): Theme {
  return (THEMES as readonly string[]).includes(value ?? "") ? (value as Theme) : DEFAULT_THEME;
}

/** Whether a choice means dark mode, given the OS preference. */
export function resolvesDark(theme: Theme, osPrefersDark: boolean): boolean {
  return theme === "dark" || (theme === "system" && osPrefersDark);
}

/**
 * Inline <head> script: reads the theme cookie, sets `data-theme` and the
 * `dark` class on <html> before first paint, and follows the OS while the
 * choice is `system`. A static string; the cookie value is only compared,
 * never inserted into the page.
 */
export const THEME_SCRIPT = `(function(){try{var d=document.documentElement,m=window.matchMedia("(prefers-color-scheme: dark)"),c=document.cookie.match(/(?:^|; )${THEME_COOKIE}=([^;]*)/),t=c?c[1]:"";if(t!=="dark"&&t!=="system")t="${DEFAULT_THEME}";d.dataset.theme=t;var a=function(){d.classList.toggle("dark",d.dataset.theme==="dark"||(d.dataset.theme==="system"&&m.matches))};a();m.addEventListener("change",a)}catch(e){}})();`;

/** Applies a choice to the open page right away (the picker's optimistic update). */
export function applyTheme(theme: Theme): void {
  const root = document.documentElement;
  root.dataset.theme = theme;
  const osDark = window.matchMedia?.("(prefers-color-scheme: dark)").matches === true;
  root.classList.toggle("dark", resolvesDark(theme, osDark));
}

/** Whether the page is in dark mode right now (the `.dark` class on <html>). */
export function isDarkNow(): boolean {
  return typeof document !== "undefined" && document.documentElement.classList.contains("dark");
}

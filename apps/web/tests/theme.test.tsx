import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const cookieSet = vi.fn();
vi.mock("next/headers", () => ({
  cookies: async () => ({ set: cookieSet, get: () => undefined }),
}));

import {
  applyTheme,
  parseTheme,
  resolvesDark,
  THEME_COOKIE,
  THEME_SCRIPT,
} from "@/components/theme/theme";
import { setThemeAction } from "@/components/theme/theme-actions";

const setThemeSpy = vi.fn();
vi.mock("@/components/theme/theme-actions", async (importOriginal) => {
  const real = await importOriginal<typeof import("@/components/theme/theme-actions")>();
  return {
    setThemeAction: (t: Parameters<typeof real.setThemeAction>[0]) => {
      setThemeSpy(t);
      return real.setThemeAction(t);
    },
  };
});

import { ThemePicker } from "@/components/theme/theme-picker";

let osDark = false;
const listeners: (() => void)[] = [];

function stubMatchMedia() {
  vi.stubGlobal("matchMedia", (query: string) => ({
    get matches() {
      return query.includes("dark") && osDark;
    },
    media: query,
    addEventListener: (_: string, fn: () => void) => listeners.push(fn),
    removeEventListener: () => {},
  }));
}

function clearCookie() {
  document.cookie = `${THEME_COOKIE}=; max-age=0; path=/`;
}

function runThemeScript() {
  // The same string the root layout inlines in <head>.
  new Function(THEME_SCRIPT)();
}

beforeEach(() => {
  osDark = false;
  listeners.length = 0;
  stubMatchMedia();
  clearCookie();
  document.documentElement.className = "";
  delete document.documentElement.dataset.theme;
  cookieSet.mockReset();
  setThemeSpy.mockReset();
});

afterEach(() => {
  vi.unstubAllGlobals();
  clearCookie();
});

describe("parseTheme", () => {
  it("keeps known choices and defaults everything else to light", () => {
    expect(parseTheme("dark")).toBe("dark");
    expect(parseTheme("system")).toBe("system");
    expect(parseTheme("light")).toBe("light");
    expect(parseTheme(undefined)).toBe("light");
    expect(parseTheme("")).toBe("light");
    expect(parseTheme("purple")).toBe("light");
  });

  it("resolves system from the OS preference only", () => {
    expect(resolvesDark("dark", false)).toBe(true);
    expect(resolvesDark("light", true)).toBe(false);
    expect(resolvesDark("system", true)).toBe(true);
    expect(resolvesDark("system", false)).toBe(false);
  });
});

describe("inline theme script", () => {
  it("is light with no cookie, even when the OS is dark", () => {
    osDark = true;
    runThemeScript();
    expect(document.documentElement.classList.contains("dark")).toBe(false);
    expect(document.documentElement.dataset.theme).toBe("light");
  });

  it("applies a dark cookie", () => {
    document.cookie = `${THEME_COOKIE}=dark; path=/`;
    runThemeScript();
    expect(document.documentElement.classList.contains("dark")).toBe(true);
  });

  it("ignores an unknown cookie value", () => {
    document.cookie = `${THEME_COOKIE}=%3Cscript%3E; path=/`;
    runThemeScript();
    expect(document.documentElement.dataset.theme).toBe("light");
    expect(document.documentElement.classList.contains("dark")).toBe(false);
  });

  it("follows the OS for system, including later changes", () => {
    document.cookie = `${THEME_COOKIE}=system; path=/`;
    osDark = true;
    runThemeScript();
    expect(document.documentElement.classList.contains("dark")).toBe(true);
    osDark = false;
    listeners.forEach((fn) => fn());
    expect(document.documentElement.classList.contains("dark")).toBe(false);
  });

  it("stops following the OS once the user picks light", () => {
    document.cookie = `${THEME_COOKIE}=system; path=/`;
    runThemeScript();
    applyTheme("light");
    osDark = true;
    listeners.forEach((fn) => fn());
    expect(document.documentElement.classList.contains("dark")).toBe(false);
  });
});

describe("setThemeAction", () => {
  it("stores the choice in a year-long, script-readable cookie", async () => {
    await setThemeAction("dark");
    expect(cookieSet).toHaveBeenCalledWith(
      THEME_COOKIE,
      "dark",
      expect.objectContaining({ path: "/", maxAge: 31536000, sameSite: "lax", httpOnly: false }),
    );
  });

  it("stores the default for an unknown value", async () => {
    await setThemeAction("neon" as never);
    expect(cookieSet).toHaveBeenCalledWith(THEME_COOKIE, "light", expect.anything());
  });
});

describe("ThemePicker", () => {
  it("shows the current choice and switches the page at once", () => {
    render(<ThemePicker initial="light" />);
    expect(screen.getByRole("radio", { name: "Light" })).toHaveAttribute("aria-checked", "true");

    fireEvent.click(screen.getByRole("radio", { name: "Dark" }));

    expect(screen.getByRole("radio", { name: "Dark" })).toHaveAttribute("aria-checked", "true");
    expect(document.documentElement.classList.contains("dark")).toBe(true);
    expect(document.documentElement.dataset.theme).toBe("dark");
    expect(setThemeSpy).toHaveBeenCalledWith("dark");
  });

  it("resolves System from the OS", () => {
    osDark = true;
    render(<ThemePicker initial="dark" />);
    fireEvent.click(screen.getByRole("radio", { name: "System" }));
    expect(document.documentElement.classList.contains("dark")).toBe(true);
    fireEvent.click(screen.getByRole("radio", { name: "Light" }));
    expect(document.documentElement.classList.contains("dark")).toBe(false);
  });
});

import { existsSync } from "node:fs";
import path from "node:path";

import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

import LandingPage, { metadata } from "@/app/page";
import { resetWakeApiForTests } from "@/components/demo/wake-api";
import { DemoButton } from "@/components/landing/demo-button";
import { EXAMPLE_TRIP } from "@/components/landing/example-trip";
import {
  GITHUB_PROFILE_URL,
  GITHUB_REPO_URL,
  LINKEDIN_URL,
  RECRUIT_URL,
} from "@/components/landing/links";
import { SCREENS, phoneSrc, screenSrc } from "@/components/landing/screens";

const router = { push: vi.fn(), refresh: vi.fn() };
vi.mock("next/navigation", () => ({ useRouter: () => router }));

const signInWithPassword = vi.fn();
vi.mock("@/lib/supabase/browser", () => ({
  createClient: () => ({ auth: { signInWithPassword } }),
}));

const getUser = vi.fn();
vi.mock("@supabase/ssr", () => ({
  createServerClient: () => ({ auth: { getUser } }),
}));

beforeEach(() => {
  vi.clearAllMocks();
});

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("landing page", () => {
  it("links Sign in and the sample trip, and has no sign-up link (P7-D15)", () => {
    render(<LandingPage />);
    const header = screen.getByRole("banner");
    expect(within(header).getByRole("link", { name: "Sign in" })).toHaveAttribute("href", "/sign-in");
    expect(within(header).getByRole("link", { name: "GitHub" })).toHaveAttribute("href", GITHUB_REPO_URL);
    expect(screen.getByRole("link", { name: "View sample trip" })).toHaveAttribute("href", "/sample-trip");
    expect(document.querySelector('a[href="/sign-up"]')).toBeNull();
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(
      "Know where to charge on your next EV trip.",
    );
  });

  it("has one source link, in the header, and no second logo in the hero", () => {
    const { container } = render(<LandingPage />);
    const repoLinks = [...container.querySelectorAll("a")].filter((a) => a.href === GITHUB_REPO_URL);
    expect(repoLinks).toHaveLength(1);
    expect(screen.getByRole("banner")).toContainElement(repoLinks[0]);
    // The logo links home from the header and the footer only.
    expect(screen.getAllByRole("link", { name: "ChargeWaze home" })).toHaveLength(2);
  });

  it("shows the demo's DC to New York plan as an example result", () => {
    render(<LandingPage />);
    const example = screen.getByRole("figure", { name: /Washington, DC\s*to\s*New York, NY/ });
    expect(example).toHaveTextContent(`${EXAMPLE_TRIP.distance} · 1 stop · ${EXAMPLE_TRIP.total}`);
    expect(example).toHaveTextContent(EXAMPLE_TRIP.stop.name);
    expect(example).toHaveTextContent(`Arrive with ${EXAMPLE_TRIP.arrival}`);
  });

  it("links the opportunities line and the footer byline, in new tabs", () => {
    render(<LandingPage />);
    expect(screen.queryByRole("link", { name: "Join me" })).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Recruit me" })).not.toBeInTheDocument();
    const jobs = screen.getByRole("link", { name: "I'm looking for software engineering opportunities" });
    expect(jobs).toHaveAttribute("href", RECRUIT_URL);
    expect(RECRUIT_URL).toBe("https://www.linkedin.com/in/ayush-regmi-b4729217b/");

    const footer = screen.getByRole("contentinfo");
    expect(footer).toHaveTextContent("Built by Ayush Regmi · GitHub · LinkedIn");
    const github = within(footer).getByRole("link", { name: "GitHub" });
    const linkedin = within(footer).getByRole("link", { name: "LinkedIn" });
    expect(github).toHaveAttribute("href", GITHUB_PROFILE_URL);
    expect(linkedin).toHaveAttribute("href", LINKEDIN_URL);
    for (const link of [jobs, github, linkedin]) {
      expect(link).toHaveAttribute("target", "_blank");
      expect(link).toHaveAttribute("rel", "noopener noreferrer");
    }
  });

  it("doesn't promise the battery never drops below the reserve", () => {
    render(<LandingPage />);
    const main = screen.getByRole("main");
    expect(main).toHaveTextContent("estimated energy use and the battery reserve you set");
    expect(main).not.toHaveTextContent(/never drop|without dropping/);
    expect(metadata.description).not.toMatch(/never drop/);
  });

  it("makes Explore demo the main button, or the sample trip without demo credentials", () => {
    vi.stubEnv("NEXT_PUBLIC_DEMO_EMAIL", "");
    vi.stubEnv("NEXT_PUBLIC_DEMO_PASSWORD", "");
    const { unmount } = render(<LandingPage />);
    expect(screen.queryByRole("button", { name: "Explore demo" })).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: "View sample trip" })).toHaveClass("bg-primary");
    unmount();

    vi.stubEnv("NEXT_PUBLIC_DEMO_EMAIL", "demo@example.com");
    vi.stubEnv("NEXT_PUBLIC_DEMO_PASSWORD", "public-demo");
    render(<LandingPage />);
    const demo = screen.getByRole("button", { name: "Explore demo" });
    const sample = screen.getByRole("link", { name: "View sample trip" });
    expect(demo).toBeVisible();
    expect(demo).toHaveClass("bg-primary");
    expect(sample).not.toHaveClass("bg-primary");
    expect(demo.compareDocumentPosition(sample) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it("swaps the screenshot when another tab is picked", () => {
    render(<LandingPage />);
    const tabs = screen.getAllByRole("tab");
    expect(tabs.map((t) => t.textContent)).toEqual(["Trip planner", "Chargers", "Analytics"]);
    // Trip planner is selected by default, and its screenshot is loaded eagerly.
    expect(tabs[0]).toHaveAttribute("aria-selected", "true");
    const panel = () => screen.getByRole("tabpanel");
    const first = within(panel()).getAllByRole("img", { hidden: true })[0];
    expect(first).toHaveAttribute("src", screenSrc("planner", "light"));
    expect(first).toHaveAttribute("loading", "eager");

    fireEvent.mouseDown(tabs[1], { button: 0 });
    expect(tabs[1]).toHaveAttribute("aria-selected", "true");
    expect(tabs[0]).toHaveAttribute("aria-selected", "false");
    expect(within(panel()).getAllByRole("img", { hidden: true })[0]).toHaveAttribute(
      "src",
      screenSrc("charging", "light"),
    );

    fireEvent.mouseDown(tabs[2], { button: 0 });
    expect(tabs[2]).toHaveAttribute("aria-selected", "true");
    const images = within(panel()).getAllByRole("img", { hidden: true });
    expect(images.map((i) => i.getAttribute("src"))).toEqual([
      screenSrc("analytics", "light"),
      screenSrc("analytics", "dark"),
    ]);
    expect(within(panel()).getByText(SCREENS[2].title)).toBeInTheDocument();
  });

  it("serves a phone crop below sm and links the full screenshot", () => {
    const { container } = render(<LandingPage />);
    const panel = screen.getByRole("tabpanel");
    const sources = [...panel.querySelectorAll("picture > source")];
    expect(sources.map((s) => s.getAttribute("media"))).toEqual([
      "(max-width: 639px)",
      "(max-width: 639px)",
    ]);
    expect(sources[0].getAttribute("srcset")).toContain(phoneSrc("planner", "light", 1170));
    expect(sources[1].getAttribute("srcset")).toContain(phoneSrc("planner", "dark", 1170));
    const full = within(panel).getAllByRole("link", { name: "Open the full screenshot", hidden: true });
    expect(full.map((a) => a.getAttribute("href"))).toEqual([
      screenSrc("planner", "light", 2880),
      screenSrc("planner", "dark", 2880),
    ]);
    // The car card has its own phone crop too.
    const car = container.querySelector('section[aria-label="The dashboard"] source');
    expect(car?.getAttribute("srcset")).toContain(phoneSrc("car", "light", 780));
  });

  it("shows the dashboard's car card above the tabs, in both themes", () => {
    render(<LandingPage />);
    const car = screen.getByRole("region", { name: "The dashboard" });
    const images = within(car).getAllByRole("img", { hidden: true });
    expect(images.map((i) => i.getAttribute("src"))).toEqual([
      screenSrc("car", "light"),
      screenSrc("car", "dark"),
    ]);
    expect(images[0]).toHaveAccessibleName(/Tesla Model Y at 65 % battery/);
    const tour = screen.getByRole("region", { name: "A look at the app" });
    expect(car.compareDocumentPosition(tour) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it("has every screenshot it points to", () => {
    const ids = [...SCREENS.map((s) => s.id), "car" as const];
    const files: string[] = [];
    for (const id of ids) {
      for (const theme of ["light", "dark"] as const) {
        for (const width of [1440, 2880] as const) files.push(screenSrc(id, theme, width));
        for (const width of [780, 1170] as const) files.push(phoneSrc(id, theme, width));
      }
    }
    for (const f of files) {
      const file = path.join(__dirname, "..", "public", f);
      expect(existsSync(file), file).toBe(true);
    }
  });
});

describe("DemoButton", () => {
  beforeEach(() => {
    // The API's /health answers at once (the slow paths: demo-open.test.tsx).
    resetWakeApiForTests();
    vi.stubGlobal("fetch", vi.fn(async () => new Response("{}", { status: 200 })));
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("signs in to the demo account and opens the dashboard", async () => {
    signInWithPassword.mockResolvedValue({ error: null });
    render(<DemoButton email="demo@example.com" password="public-demo" />);
    fireEvent.click(screen.getByRole("button", { name: "Explore demo" }));
    await waitFor(() => expect(router.push).toHaveBeenCalledWith("/dashboard"));
    expect(signInWithPassword).toHaveBeenCalledWith({
      email: "demo@example.com",
      password: "public-demo",
    });
  });

  it("shows an error and re-enables the button when sign-in fails", async () => {
    signInWithPassword.mockResolvedValue({ error: new Error("Invalid login") });
    render(<DemoButton email="demo@example.com" password="public-demo" />);
    fireEvent.click(screen.getByRole("button", { name: "Explore demo" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Invalid login");
    expect(screen.getByRole("button", { name: "Try again" })).toBeEnabled();
    expect(router.push).not.toHaveBeenCalled();
  });
});

describe("proxy", () => {
  async function run(pathname: string, user: object | null) {
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "http://supabase.test");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY", "anon");
    getUser.mockResolvedValue({ data: { user } });
    const { proxy } = await import("@/proxy");
    return proxy(new NextRequest(`http://localhost${pathname}`));
  }

  it("lets a signed-out visitor see the landing page", async () => {
    const res = await run("/", null);
    expect(res.headers.get("location")).toBeNull();
  });

  it("still sends a signed-out visitor from app pages to sign-in", async () => {
    const res = await run("/dashboard", null);
    expect(res.headers.get("location")).toBe("http://localhost/sign-in?next=%2Fdashboard");
  });

  it("sends a signed-in user from sign-in on to the dashboard", async () => {
    const res = await run("/sign-in", { id: "u1" });
    expect(res.headers.get("location")).toBe("http://localhost/dashboard");
  });
});

import { existsSync } from "node:fs";
import path from "node:path";

import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

import LandingPage from "@/app/page";
import { resetWakeApiForTests } from "@/components/demo/wake-api";
import { DemoButton } from "@/components/landing/demo-button";
import { GITHUB_REPO_URL, RECRUIT_URL } from "@/components/landing/links";
import { SCREENS, screenSrc } from "@/components/landing/screens";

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
  it("links Sign in, Sign up and Start for free to the auth pages", () => {
    render(<LandingPage />);
    const header = screen.getByRole("banner");
    expect(within(header).getByRole("link", { name: "Sign in" })).toHaveAttribute("href", "/sign-in");
    expect(within(header).getByRole("link", { name: "Sign up" })).toHaveAttribute("href", "/sign-up");
    expect(within(header).getByRole("link", { name: "GitHub" })).toHaveAttribute("href", GITHUB_REPO_URL);
    expect(screen.getByRole("link", { name: "Start for free" })).toHaveAttribute("href", "/sign-up");
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(/plan ev trips/i);
  });

  it("links Join me to the repo and Recruit me to LinkedIn, in new tabs", () => {
    render(<LandingPage />);
    const join = screen.getByRole("link", { name: "Join me" });
    const recruit = screen.getByRole("link", { name: "Recruit me" });
    expect(join).toHaveAttribute("href", "https://github.com/ayush-regmi/ChargeWaze");
    expect(recruit).toHaveAttribute("href", RECRUIT_URL);
    expect(RECRUIT_URL).toBe("https://www.linkedin.com/in/ayush-regmi-b4729217b/");
    for (const link of [join, recruit]) {
      expect(link).toHaveAttribute("target", "_blank");
      expect(link).toHaveAttribute("rel", "noopener noreferrer");
    }
  });

  it("hides Get a demo without demo credentials and shows it with them", () => {
    vi.stubEnv("NEXT_PUBLIC_DEMO_EMAIL", "");
    vi.stubEnv("NEXT_PUBLIC_DEMO_PASSWORD", "");
    const { unmount } = render(<LandingPage />);
    expect(screen.queryByRole("button", { name: "Get a demo" })).not.toBeInTheDocument();
    unmount();

    vi.stubEnv("NEXT_PUBLIC_DEMO_EMAIL", "demo@example.com");
    vi.stubEnv("NEXT_PUBLIC_DEMO_PASSWORD", "public-demo");
    render(<LandingPage />);
    expect(screen.getByRole("button", { name: "Get a demo" })).toBeVisible();
  });

  it("swaps the screenshot when another tab is picked", () => {
    render(<LandingPage />);
    const tabs = screen.getAllByRole("tab");
    expect(tabs.map((t) => t.textContent)).toEqual(["Analytics", "Trip planner", "Charging"]);
    // Analytics is selected by default, and its screenshot is loaded eagerly.
    expect(tabs[0]).toHaveAttribute("aria-selected", "true");
    const panel = () => screen.getByRole("tabpanel");
    const first = within(panel()).getAllByRole("img", { hidden: true })[0];
    expect(first).toHaveAttribute("src", screenSrc("analytics", "light"));
    expect(first).toHaveAttribute("loading", "eager");

    fireEvent.mouseDown(tabs[1], { button: 0 });
    expect(tabs[1]).toHaveAttribute("aria-selected", "true");
    expect(tabs[0]).toHaveAttribute("aria-selected", "false");
    expect(within(panel()).getAllByRole("img", { hidden: true })[0]).toHaveAttribute(
      "src",
      screenSrc("planner", "light"),
    );

    fireEvent.mouseDown(tabs[2], { button: 0 });
    expect(tabs[2]).toHaveAttribute("aria-selected", "true");
    const images = within(panel()).getAllByRole("img", { hidden: true });
    expect(images.map((i) => i.getAttribute("src"))).toEqual([
      screenSrc("charging", "light"),
      screenSrc("charging", "dark"),
    ]);
    expect(within(panel()).getByText(SCREENS[2].title)).toBeInTheDocument();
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
    for (const id of ids) {
      for (const theme of ["light", "dark"] as const) {
        for (const width of [1440, 2880] as const) {
          const file = path.join(__dirname, "..", "public", screenSrc(id, theme, width));
          expect(existsSync(file), file).toBe(true);
        }
      }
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
    fireEvent.click(screen.getByRole("button", { name: "Get a demo" }));
    await waitFor(() => expect(router.push).toHaveBeenCalledWith("/dashboard"));
    expect(signInWithPassword).toHaveBeenCalledWith({
      email: "demo@example.com",
      password: "public-demo",
    });
  });

  it("shows an error and re-enables the button when sign-in fails", async () => {
    signInWithPassword.mockResolvedValue({ error: new Error("Invalid login") });
    render(<DemoButton email="demo@example.com" password="public-demo" />);
    fireEvent.click(screen.getByRole("button", { name: "Get a demo" }));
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

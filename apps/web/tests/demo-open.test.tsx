import { act, fireEvent, render, screen } from "@testing-library/react";
import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import SampleTripPage from "@/app/sample-trip/page";
import { DemoSignIn } from "@/components/demo/demo-sign-in";
import { SAMPLE_TRIP } from "@/components/demo/sample-trip";
import { GIVE_UP_AFTER_MS, SLOW_AFTER_MS } from "@/components/demo/use-open-demo";
import { AWAKE_FOR_MS, RETRY_DELAY_MS, resetWakeApiForTests, wakeApi } from "@/components/demo/wake-api";
import { DemoButton } from "@/components/landing/demo-button";

/**
 * P7-F16: the demo buttons wake the API before opening the Dashboard, offer
 * the sample trip when opening is slow, and give up with "Try again".
 */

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

const HEALTH = "http://api.test/health";

/** A fetch whose /health answers resolve only when the test says so. */
function deferredHealth() {
  const waiting: ((res: Response) => void)[] = [];
  const fetchMock = vi.fn(
    () => new Promise<Response>((resolve) => waiting.push(resolve)),
  );
  return {
    fetchMock,
    answer(status = 200) {
      waiting.splice(0).forEach((resolve) => resolve(new Response("{}", { status })));
    },
  };
}

async function advance(ms: number) {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(ms);
  });
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubEnv("NEXT_PUBLIC_API_BASE_URL", "http://api.test");
  resetWakeApiForTests();
  signInWithPassword.mockReset().mockResolvedValue({ error: null });
  router.push.mockReset();
  router.refresh.mockReset();
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("wakeApi", () => {
  it("shares one health check and trusts it for a while", async () => {
    const health = deferredHealth();
    vi.stubGlobal("fetch", health.fetchMock);

    const first = wakeApi();
    const second = wakeApi();
    expect(health.fetchMock).toHaveBeenCalledTimes(1);
    expect(health.fetchMock).toHaveBeenCalledWith(HEALTH, { cache: "no-store" });

    health.answer();
    await Promise.all([first, second]);
    await wakeApi();
    expect(health.fetchMock).toHaveBeenCalledTimes(1);

    // Render stops the API after 15 idle minutes; check again after 10.
    vi.advanceTimersByTime(AWAKE_FOR_MS);
    void wakeApi();
    expect(health.fetchMock).toHaveBeenCalledTimes(2);
  });

  it("keeps checking until the API answers 2xx", async () => {
    const statuses = [502, 200];
    const fetchMock = vi.fn(async () => new Response("{}", { status: statuses.shift() }));
    vi.stubGlobal("fetch", fetchMock);

    let awake = false;
    void wakeApi().then(() => (awake = true));
    await vi.advanceTimersByTimeAsync(0);
    expect(awake).toBe(false);
    await vi.advanceTimersByTimeAsync(RETRY_DELAY_MS);
    expect(awake).toBe(true);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("never counts a non-ok, opaque or CORS-refused answer as awake", async () => {
    // A gateway error during a start, an unreadable (opaque) answer, and a
    // CORS refusal, in turn, then the same again: none may mark it awake.
    const answers: (() => Response)[] = [
      () => new Response("bad gateway", { status: 502 }),
      () => ({ ok: true, type: "opaque", status: 0 }) as Response,
      () => {
        throw new TypeError("Failed to fetch");
      },
    ];
    let calls = 0;
    const fetchMock = vi.fn(async () => answers[calls++ % answers.length]());
    vi.stubGlobal("fetch", fetchMock);

    let awake = false;
    void wakeApi().then(() => (awake = true));
    await vi.advanceTimersByTimeAsync(RETRY_DELAY_MS * 5);
    expect(fetchMock.mock.calls.length).toBeGreaterThanOrEqual(6);
    expect(awake).toBe(false);
    // Only ever a readable request, never a no-cors one.
    for (const call of fetchMock.mock.calls as unknown as [string, RequestInit][]) {
      expect(call[1]).toEqual({ cache: "no-store" });
    }
  });
});

describe("opening the demo", () => {
  it("starts waking the API when the button mounts", () => {
    const health = deferredHealth();
    vi.stubGlobal("fetch", health.fetchMock);
    render(<DemoButton email="demo@example.com" password="public-demo" />);
    expect(health.fetchMock).toHaveBeenCalledWith(HEALTH, { cache: "no-store" });
  });

  it("waits for the API before opening the Dashboard", async () => {
    const health = deferredHealth();
    vi.stubGlobal("fetch", health.fetchMock);
    render(<DemoSignIn email="demo@example.com" password="public-demo" />);

    fireEvent.click(screen.getByRole("button", { name: "Explore the demo" }));
    await advance(1_000);
    expect(signInWithPassword).toHaveBeenCalled();
    expect(router.push).not.toHaveBeenCalled();
    expect(screen.getByRole("button", { name: "Opening the demo…" })).toBeDisabled();

    health.answer();
    await advance(0);
    expect(router.push).toHaveBeenCalledWith("/dashboard");
  });

  it("offers the sample trip after 8 s, then still opens the Dashboard", async () => {
    const health = deferredHealth();
    vi.stubGlobal("fetch", health.fetchMock);
    render(<DemoButton email="demo@example.com" password="public-demo" />);

    fireEvent.click(screen.getByRole("button", { name: "Explore demo" }));
    await advance(SLOW_AFTER_MS - 1);
    expect(screen.queryByRole("link", { name: "View sample trip" })).toBeNull();

    await advance(1);
    expect(screen.getByRole("status")).toHaveTextContent("Still opening");
    expect(screen.getByRole("link", { name: "View sample trip" })).toHaveAttribute(
      "href",
      "/sample-trip",
    );
    expect(screen.getByRole("button", { name: "Opening the demo…" })).toBeDisabled();

    health.answer();
    await advance(0);
    expect(router.push).toHaveBeenCalledWith("/dashboard");
  });

  it("gives up after the deadline with Try again and the sample trip", async () => {
    const health = deferredHealth();
    vi.stubGlobal("fetch", health.fetchMock);
    render(<DemoSignIn email="demo@example.com" password="public-demo" />);

    fireEvent.click(screen.getByRole("button", { name: "Explore the demo" }));
    await advance(GIVE_UP_AFTER_MS);

    expect(screen.getByRole("alert")).toHaveTextContent("The demo took too long to open.");
    expect(screen.getByRole("link", { name: "View sample trip" })).toHaveAttribute(
      "href",
      "/sample-trip",
    );
    expect(router.push).not.toHaveBeenCalled();

    // A late answer from the first attempt doesn't navigate on its own.
    health.answer();
    await advance(0);
    expect(router.push).not.toHaveBeenCalled();

    // The API is awake now, so Try again opens the Dashboard.
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    await advance(0);
    expect(router.push).toHaveBeenCalledWith("/dashboard");
  });

  it("shows a refused sign-in at once, without waiting for the API", async () => {
    const health = deferredHealth(); // The API never answers in this test.
    vi.stubGlobal("fetch", health.fetchMock);
    signInWithPassword.mockResolvedValue({ error: new Error("Invalid login credentials") });
    render(<DemoButton email="demo@example.com" password="wrong" />);

    fireEvent.click(screen.getByRole("button", { name: "Explore demo" }));
    await advance(0);
    expect(screen.getByRole("alert")).toHaveTextContent(
      "The demo couldn't open: Invalid login credentials",
    );
    expect(screen.getByRole("link", { name: "View sample trip" })).toHaveAttribute(
      "href",
      "/sample-trip",
    );
    expect(screen.getByRole("button", { name: "Try again" })).toBeEnabled();
    expect(router.push).not.toHaveBeenCalled();
  });

  it("shows the timeout if the navigation itself never lands", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response("{}", { status: 200 })));
    render(<DemoButton email="demo@example.com" password="public-demo" />);

    fireEvent.click(screen.getByRole("button", { name: "Explore demo" }));
    await advance(0);
    expect(router.push).toHaveBeenCalledWith("/dashboard");

    await advance(GIVE_UP_AFTER_MS);
    expect(screen.getByRole("alert")).toHaveTextContent("The demo took too long to open.");
    expect(screen.getByRole("button", { name: "Try again" })).toBeEnabled();
  });
});

describe("DemoSignIn link variant", () => {
  const LABEL = "Explore the demo without an account";

  it("is one text button, no callout, and opens the Dashboard", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response("{}", { status: 200 })));
    render(<DemoSignIn email="demo@example.com" password="public-demo" variant="link" />);

    expect(screen.getAllByRole("button")).toHaveLength(1);
    expect(screen.queryByRole("heading")).toBeNull();
    expect(screen.queryByText(/Just looking around/)).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: LABEL }));
    await advance(0);
    expect(signInWithPassword).toHaveBeenCalledWith({
      email: "demo@example.com",
      password: "public-demo",
    });
    expect(router.push).toHaveBeenCalledWith("/dashboard");
  });

  it("offers the sample trip when slow and on timeout, in one line", async () => {
    const health = deferredHealth();
    vi.stubGlobal("fetch", health.fetchMock);
    render(<DemoSignIn email="demo@example.com" password="public-demo" variant="link" />);

    fireEvent.click(screen.getByRole("button", { name: LABEL }));
    await advance(SLOW_AFTER_MS);
    expect(screen.getByRole("button", { name: "Opening the demo…" })).toBeDisabled();
    expect(screen.getByRole("status")).toHaveTextContent("Still opening");
    expect(screen.getByRole("link", { name: "View sample trip" })).toHaveAttribute(
      "href",
      "/sample-trip",
    );

    await advance(GIVE_UP_AFTER_MS);
    const alert = screen.getByRole("alert");
    expect(alert.tagName).toBe("P");
    expect(alert).toHaveTextContent("The demo took too long to open. View sample trip");
    expect(screen.getByRole("button", { name: "Try again" })).toBeEnabled();
  });

  it("shows a sign-in error inline, in one line", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response("{}", { status: 200 })));
    signInWithPassword.mockResolvedValue({ error: new Error("Invalid login credentials") });
    render(<DemoSignIn email="demo@example.com" password="wrong" variant="link" />);

    fireEvent.click(screen.getByRole("button", { name: LABEL }));
    await advance(0);
    const alert = screen.getByRole("alert");
    expect(alert.tagName).toBe("P");
    expect(alert).toHaveTextContent("The demo couldn't open: Invalid login credentials");
    expect(router.push).not.toHaveBeenCalled();
    expect(screen.getByRole("button", { name: "Try again" })).toBeEnabled();
  });
});

describe("sample trip page", () => {
  it("shows the DC → New York plan without calling the API", () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    render(<SampleTripPage />);

    expect(
      screen.getByRole("heading", { level: 1, name: "Washington, DC to New York, NY" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "1 charging stop · arrive with 16%" })).toBeInTheDocument();
    expect(screen.getByText("229 mi")).toBeInTheDocument();
    expect(screen.getByText("4 h 30 min")).toBeInTheDocument();
    expect(screen.getByText("Clara Barton Service Area")).toBeInTheDocument();
    expect(screen.getByText("22% → 56% · charge 10 min")).toBeInTheDocument();
    expect(screen.getByText("Leave with 65%")).toBeInTheDocument();
    expect(screen.getByText("Arrive with 16%")).toBeInTheDocument();
    // No demo credentials in this test, so no live-demo button either.
    expect(screen.queryByRole("button")).toBeNull();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("names only the two cities: no home address in the snapshot", () => {
    expect(SAMPLE_TRIP.origin).toBe("Washington, DC");
    expect(SAMPLE_TRIP.destination).toBe("New York, NY");
    const text = JSON.stringify(SAMPLE_TRIP);
    expect(text).not.toMatch(/frederick|toronto|\b\d+ [A-Z][a-z]+ (St|Ave|Rd|Dr|Ln|Ct)\b/i);
    expect(text).not.toMatch(/"(lat|lon|latitude|longitude|coordinates|address)"/i);
  });

  it("adds up: stops, charging time and total", () => {
    const charging = SAMPLE_TRIP.stops.reduce((sum, s) => sum + s.charge_min, 0);
    expect(charging).toBe(SAMPLE_TRIP.charging_min);
    // The planner rounds each line on its own, so the parts can be a minute off.
    const parts =
      SAMPLE_TRIP.route.driving_min +
      SAMPLE_TRIP.charging_min +
      SAMPLE_TRIP.detour_min +
      SAMPLE_TRIP.stop_overhead_min;
    expect(Math.abs(parts - SAMPLE_TRIP.total_min)).toBeLessThanOrEqual(1);
  });
});

describe("proxy", () => {
  async function run(pathname: string) {
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "http://supabase.test");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY", "anon");
    getUser.mockResolvedValue({ data: { user: null } });
    const { proxy } = await import("@/proxy");
    return proxy(new NextRequest(`http://localhost${pathname}`));
  }

  it("serves the sample trip to a signed-out visitor, no redirect", async () => {
    const res = await run("/sample-trip");
    expect(res.headers.get("location")).toBeNull();
  });

  it("opens only that exact path", async () => {
    const res = await run("/sample-trip-other");
    expect(res.headers.get("location")).toBe(
      "http://localhost/sign-in?next=%2Fsample-trip-other",
    );
  });
});

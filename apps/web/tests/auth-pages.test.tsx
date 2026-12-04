import { render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import SignInPage from "@/app/(auth)/sign-in/page";
import SignUpPage from "@/app/(auth)/sign-up/page";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
  useSearchParams: () => new URLSearchParams(""),
}));
vi.mock("@/lib/supabase/browser", () => ({
  createClient: () => ({ auth: {} }),
}));

afterEach(() => {
  vi.unstubAllEnvs();
});

function stubDemo(on: boolean) {
  vi.stubEnv("NEXT_PUBLIC_DEMO_EMAIL", on ? "demo@example.com" : "");
  vi.stubEnv("NEXT_PUBLIC_DEMO_PASSWORD", on ? "public-demo" : "");
}

/** True when `a` comes before `b` in document order. */
function precedes(a: Element, b: Element) {
  return Boolean(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING);
}

describe.each([
  ["sign-in", SignInPage, "Sign in"],
  ["sign-up", SignUpPage, "Sign up"],
] as const)("%s page", (_name, Page, submit) => {
  it("puts Explore the demo under the form", () => {
    stubDemo(true);
    render(<Page />);
    const submitButton = screen.getByRole("button", { name: submit });
    const demo = screen.getByRole("region", { name: "Just looking around?" });
    expect(precedes(submitButton, demo)).toBe(true);
    expect(screen.getByRole("button", { name: "Explore the demo" })).toBeInTheDocument();
  });

  it("has no demo callout without demo credentials", () => {
    stubDemo(false);
    render(<Page />);
    expect(screen.queryByRole("button", { name: "Explore the demo" })).toBeNull();
  });

  it("uses the brand (default) button for the submit", () => {
    stubDemo(false);
    render(<Page />);
    expect(screen.getByRole("button", { name: submit }).className).toContain("bg-primary");
  });
});

describe.each([
  ["sign-up", SignUpPage, "Find fast chargers your car can use", "charging"],
  ["sign-in", SignInPage, "Plan a trip with charging stops", "planner"],
] as const)("%s showcase", (_name, Page, title, shot) => {
  it("shows its own screen as decorative phone screenshots beside the form", () => {
    stubDemo(false);
    render(<Page />);
    const showcase = screen.getByTestId("auth-showcase");
    expect(showcase).toHaveClass("hidden", "lg:flex");
    expect(screen.getByRole("complementary", { name: title })).toBe(showcase);
    const shots = showcase.querySelectorAll("img");
    expect(shots).toHaveLength(2);
    const pattern = new RegExp(`^/auth/${shot}-(light|dark)-540\\.webp$`);
    for (const img of shots) {
      expect(img).toHaveAttribute("alt", "");
      expect(img).toHaveAttribute("loading", "lazy");
      expect(img.getAttribute("src")).toMatch(pattern);
      expect(img.getAttribute("srcset")).toContain(`/auth/${shot}-`);
      expect(img.getAttribute("srcset")).toContain("1080w");
    }
    expect(screen.getByRole("link", { name: "ChargeWaze home" })).toHaveAttribute("href", "/");
  });
});

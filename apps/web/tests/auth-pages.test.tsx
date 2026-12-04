import { render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import AuthLayout from "@/app/(auth)/layout";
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

describe("auth layout", () => {
  it("shows the Charging screenshots as decorative images beside the form", () => {
    render(
      <AuthLayout>
        <p>form</p>
      </AuthLayout>,
    );
    const showcase = screen.getByTestId("auth-showcase");
    expect(showcase).toHaveClass("hidden", "lg:flex");
    expect(
      screen.getByRole("complementary", { name: "Find fast chargers your car can use" }),
    ).toBe(showcase);
    const shots = showcase.querySelectorAll("img");
    expect(shots).toHaveLength(2);
    for (const img of shots) {
      expect(img).toHaveAttribute("alt", "");
      expect(img.getAttribute("src")).toMatch(/^\/auth\/charging-(light|dark)-960\.webp$/);
    }
    expect(screen.getByRole("link", { name: "ChargeWaze home" })).toHaveAttribute("href", "/");
  });
});

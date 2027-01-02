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
  ["sign-up", SignUpPage, "Create account"],
] as const)("%s page", (_name, Page, submit) => {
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

describe("demo entry point (P7-D11)", () => {
  it("sign-in offers the demo as one link right under the heading", () => {
    stubDemo(true);
    render(<SignInPage />);
    const heading = screen.getByRole("heading", { level: 1, name: "Sign in to ChargeWaze" });
    const demo = screen.getByRole("button", { name: "Explore the demo without an account" });
    const submitButton = screen.getByRole("button", { name: "Sign in" });
    expect(precedes(heading, demo)).toBe(true);
    expect(precedes(demo, submitButton)).toBe(true);
    expect(screen.queryByRole("region", { name: "Just looking around?" })).toBeNull();
  });

  it("sign-up keeps the demo callout under the form", () => {
    stubDemo(true);
    render(<SignUpPage />);
    const submitButton = screen.getByRole("button", { name: "Create account" });
    const demo = screen.getByRole("region", { name: "Just looking around?" });
    expect(precedes(submitButton, demo)).toBe(true);
    expect(screen.getByRole("button", { name: "Explore the demo" })).toBeInTheDocument();
  });
});

describe("auth copy and fields (P7-F15)", () => {
  it("says on sign-up that accounts are invite-only (P7-D15)", () => {
    stubDemo(false);
    render(<SignUpPage />);
    expect(screen.getByText(/Accounts are invite-only for now/)).toBeInTheDocument();
  });

  it("drops the social-provider line from sign-in and links Forgot password", () => {
    stubDemo(false);
    render(<SignInPage />);
    expect(screen.getByRole("heading", { level: 1, name: "Sign in to ChargeWaze" })).toBeInTheDocument();
    expect(screen.queryByText(/social provider/i)).toBeNull();
    expect(screen.getByRole("link", { name: "Forgot password?" })).toHaveAttribute(
      "href",
      "/forgot-password",
    );
    expect(screen.getByRole("link", { name: "Sign up" })).toHaveAttribute("href", "/sign-up");
  });

  it("uses the new battery line on sign-up and has no Forgot password link", () => {
    stubDemo(false);
    render(<SignUpPage />);
    expect(screen.getByText(/see how much battery each drive uses\./)).toBeInTheDocument();
    expect(screen.queryByText(/really costs in battery/)).toBeNull();
    expect(screen.queryByRole("link", { name: "Forgot password?" })).toBeNull();
    expect(screen.getByRole("link", { name: "Sign in" })).toHaveAttribute("href", "/sign-in");
  });

  it.each([
    ["sign-in", SignInPage],
    ["sign-up", SignUpPage],
  ] as const)("%s shows example placeholders", (_name, Page) => {
    stubDemo(false);
    render(<Page />);
    expect(screen.getByLabelText("Email")).toHaveAttribute("placeholder", "you@example.com");
    expect(screen.getByLabelText("Password")).toHaveAttribute("placeholder", "••••••••");
  });

  it("states the 8-character rule on sign-up before anything is submitted", () => {
    stubDemo(false);
    render(<SignUpPage />);
    const password = screen.getByLabelText("Password");
    expect(password).toHaveAccessibleDescription("At least 8 characters.");
    expect(password).toHaveAttribute("minLength", "8");
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("has no password hint on sign-in", () => {
    stubDemo(false);
    render(<SignInPage />);
    expect(screen.getByLabelText("Password")).not.toHaveAccessibleDescription();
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

import { render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { AuthForm } from "@/components/auth/auth-form";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
  useSearchParams: () => new URLSearchParams(""),
}));
vi.mock("@/lib/supabase/browser", () => ({
  createClient: () => ({ auth: {} }),
}));

describe("AuthForm OAuth buttons", () => {
  it("shows the Google mark on the Google button, hidden from screen readers", () => {
    render(<AuthForm mode="sign-in" googleEnabled appleEnabled={false} />);
    const button = screen.getByRole("button", { name: "Continue with Google" });
    const icon = within(button).getByTestId("google-icon");
    expect(icon.tagName.toLowerCase()).toBe("svg");
    expect(icon).toHaveAttribute("aria-hidden", "true");
  });

  it("has no Google button when Google sign-in is off", () => {
    render(<AuthForm mode="sign-in" googleEnabled={false} appleEnabled={false} />);
    expect(screen.queryByRole("button", { name: "Continue with Google" })).toBeNull();
    expect(screen.queryByTestId("google-icon")).toBeNull();
  });
});

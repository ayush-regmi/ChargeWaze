import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { AuthForm } from "@/components/auth/auth-form";
import {
  DEMO_RESET_REFUSED,
  ForgotPasswordForm,
  RESET_FAILED,
  RESET_RATE_LIMITED,
  RESET_SENT_MESSAGE,
} from "@/components/auth/forgot-password-form";
import {
  PASSWORD_MISMATCH,
  RESET_SESSION_GONE,
  ResetPasswordForm,
  SAME_PASSWORD,
} from "@/components/auth/reset-password-form";
import { RECOVERY_LINK_ERROR, recoveryErrorMessage } from "@/lib/auth-error";

// P7-F15: Forgot password, the reset page, the recovery branch of
// /auth/callback and the proxy rules for both pages.

let search = "";
const router = { push: vi.fn(), refresh: vi.fn() };
vi.mock("next/navigation", () => ({
  useRouter: () => router,
  useSearchParams: () => new URLSearchParams(search),
}));

const browserAuth = {
  signInWithPassword: vi.fn(),
  signUp: vi.fn(),
  resetPasswordForEmail: vi.fn(),
  updateUser: vi.fn(),
};
vi.mock("@/lib/supabase/browser", () => ({
  createClient: () => ({ auth: browserAuth }),
}));

const serverAuth = {
  getUser: vi.fn(),
  exchangeCodeForSession: vi.fn(),
  verifyOtp: vi.fn(),
};
vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({ auth: serverAuth }),
}));

vi.mock("next/server", async (importOriginal) => ({
  ...(await importOriginal<typeof import("next/server")>()),
  connection: async () => {},
}));

// proxy.ts builds its own client with @supabase/ssr.
const proxyGetUser = vi.fn();
vi.mock("@supabase/ssr", () => ({
  createServerClient: () => ({ auth: { getUser: proxyGetUser } }),
}));

const ORIGIN = "https://app.example";

beforeEach(() => {
  vi.clearAllMocks();
  search = "";
});

afterEach(() => {
  vi.unstubAllEnvs();
});

function stubDemo() {
  vi.stubEnv("NEXT_PUBLIC_DEMO_EMAIL", "demo@example.com");
  vi.stubEnv("NEXT_PUBLIC_DEMO_PASSWORD", "public-demo");
}

/** A promise the test resolves itself, to look at the pending state. */
function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((r) => (resolve = r));
  return { promise, resolve };
}

describe("AuthForm pending labels", () => {
  it("says Signing in… while signing in", async () => {
    const pending = deferred<{ error: null }>();
    browserAuth.signInWithPassword.mockReturnValue(pending.promise);
    render(<AuthForm mode="sign-in" googleEnabled={false} appleEnabled={false} />);
    fireEvent.change(screen.getByLabelText("Email"), { target: { value: "a@example.com" } });
    fireEvent.change(screen.getByLabelText("Password"), { target: { value: "password123" } });
    fireEvent.submit(screen.getByRole("button", { name: "Sign in" }).closest("form")!);
    expect(await screen.findByRole("button", { name: "Signing in…" })).toBeDisabled();
    pending.resolve({ error: null });
    await waitFor(() => expect(router.push).toHaveBeenCalledWith("/dashboard"));
  });

  it("says Creating account… while signing up", async () => {
    const pending = deferred<{ data: { session: null }; error: null }>();
    browserAuth.signUp.mockReturnValue(pending.promise);
    render(<AuthForm mode="sign-up" googleEnabled={false} appleEnabled={false} />);
    fireEvent.change(screen.getByLabelText("Email"), { target: { value: "a@example.com" } });
    fireEvent.change(screen.getByLabelText("Password"), { target: { value: "password123" } });
    fireEvent.submit(screen.getByRole("button", { name: "Create account" }).closest("form")!);
    expect(await screen.findByRole("button", { name: "Creating account…" })).toBeDisabled();
    pending.resolve({ data: { session: null }, error: null });
    expect(await screen.findByRole("status")).toHaveTextContent("Check your email");
  });
});

describe("ForgotPasswordForm", () => {
  function submit(email: string) {
    fireEvent.change(screen.getByLabelText("Email"), { target: { value: email } });
    fireEvent.submit(screen.getByRole("button", { name: "Send reset link" }).closest("form")!);
  }

  it("sends a recovery link through /auth/callback to /reset-password", async () => {
    browserAuth.resetPasswordForEmail.mockResolvedValue({ data: {}, error: null });
    render(<ForgotPasswordForm />);
    expect(screen.getByLabelText("Email")).toHaveAttribute("placeholder", "you@example.com");
    submit(" driver@example.com ");
    expect(await screen.findByRole("status")).toHaveTextContent(RESET_SENT_MESSAGE);
    expect(browserAuth.resetPasswordForEmail).toHaveBeenCalledWith("driver@example.com", {
      redirectTo: `${window.location.origin}/auth/callback?next=%2Freset-password`,
    });
  });

  it("shows the same message whether or not the account exists", async () => {
    // Supabase answers an unknown email exactly like a known one.
    browserAuth.resetPasswordForEmail.mockResolvedValue({ data: {}, error: null });
    const { unmount } = render(<ForgotPasswordForm />);
    submit("known@example.com");
    const known = (await screen.findByRole("status")).textContent;
    unmount();
    render(<ForgotPasswordForm />);
    submit("nobody@example.com");
    expect((await screen.findByRole("status")).textContent).toBe(known);
    expect(known).not.toContain("known@example.com");
  });

  it("refuses the demo account without calling Supabase", async () => {
    stubDemo();
    render(<ForgotPasswordForm />);
    submit("Demo@Example.com");
    expect(await screen.findByRole("alert")).toHaveTextContent(DEMO_RESET_REFUSED);
    expect(browserAuth.resetPasswordForEmail).not.toHaveBeenCalled();
    expect(screen.queryByRole("status")).toBeNull();
  });

  it("explains a rate limit and keeps the form", async () => {
    browserAuth.resetPasswordForEmail.mockResolvedValue({
      data: null,
      error: { status: 429, code: "over_email_send_rate_limit", message: "rate limit" },
    });
    render(<ForgotPasswordForm />);
    submit("driver@example.com");
    expect(await screen.findByRole("alert")).toHaveTextContent(RESET_RATE_LIMITED);
    expect(screen.getByRole("button", { name: "Send reset link" })).toBeEnabled();
  });

  it("never shows Supabase's own error text", async () => {
    browserAuth.resetPasswordForEmail.mockResolvedValue({
      data: null,
      error: { status: 500, message: "Error sending recovery email to driver@example.com" },
    });
    render(<ForgotPasswordForm />);
    submit("driver@example.com");
    expect(await screen.findByRole("alert")).toHaveTextContent(RESET_FAILED);
    expect(screen.getByRole("alert")).not.toHaveTextContent("driver@example.com");
  });

  it("explains a reset link that didn't work, until the user tries again", async () => {
    search = "error=exchange_failed&error_code=otp_expired&error_description=Email+link+is+invalid";
    browserAuth.resetPasswordForEmail.mockResolvedValue({ data: {}, error: null });
    render(<ForgotPasswordForm />);
    expect(screen.getByRole("alert")).toHaveTextContent(RECOVERY_LINK_ERROR);
    expect(screen.getByRole("alert")).not.toHaveTextContent(/invalid$/);
    submit("driver@example.com");
    await screen.findByRole("status");
    expect(screen.queryByText(RECOVERY_LINK_ERROR)).toBeNull();
  });

  it("lets the user send another link", async () => {
    browserAuth.resetPasswordForEmail.mockResolvedValue({ data: {}, error: null });
    render(<ForgotPasswordForm />);
    submit("driver@example.com");
    fireEvent.click(await screen.findByRole("button", { name: "send another link" }));
    expect(screen.getByRole("button", { name: "Send reset link" })).toBeInTheDocument();
  });

  it("maps only the presence of an error", () => {
    expect(recoveryErrorMessage(new URLSearchParams(""))).toBeNull();
    expect(recoveryErrorMessage(new URLSearchParams("error_code=whatever"))).toBe(RECOVERY_LINK_ERROR);
  });
});

describe("ResetPasswordForm", () => {
  function fill(password: string, confirm = password) {
    fireEvent.change(screen.getByLabelText("New password"), { target: { value: password } });
    fireEvent.change(screen.getByLabelText("Confirm new password"), { target: { value: confirm } });
    fireEvent.submit(screen.getByRole("button", { name: "Save new password" }).closest("form")!);
  }

  it("states the 8-character rule up front", () => {
    render(<ResetPasswordForm />);
    const field = screen.getByLabelText("New password");
    expect(field).toHaveAccessibleDescription("At least 8 characters.");
    expect(field).toHaveAttribute("minLength", "8");
    expect(field).toHaveAttribute("placeholder", "••••••••");
  });

  it("updates the password and lands on the dashboard", async () => {
    browserAuth.updateUser.mockResolvedValue({ data: { user: {} }, error: null });
    render(<ResetPasswordForm />);
    fill("a-new-password");
    await waitFor(() => expect(router.push).toHaveBeenCalledWith("/dashboard"));
    expect(browserAuth.updateUser).toHaveBeenCalledWith({ password: "a-new-password" });
    expect(router.refresh).toHaveBeenCalled();
  });

  it("checks the two fields match before calling Supabase", async () => {
    render(<ResetPasswordForm />);
    fill("a-new-password", "a-new-passwort");
    expect(await screen.findByRole("alert")).toHaveTextContent(PASSWORD_MISMATCH);
    expect(screen.getByLabelText("Confirm new password")).toHaveAttribute("aria-invalid", "true");
    expect(browserAuth.updateUser).not.toHaveBeenCalled();
  });

  it.each([
    [{ code: "same_password", message: "New password should be different" }, SAME_PASSWORD],
    [{ code: "session_not_found", message: "Auth session missing!" }, RESET_SESSION_GONE],
  ])("explains %o", async (err, message) => {
    browserAuth.updateUser.mockResolvedValue({ data: { user: null }, error: err });
    render(<ResetPasswordForm />);
    fill("a-new-password");
    expect(await screen.findByRole("alert")).toHaveTextContent(message);
    expect(screen.getByRole("button", { name: "Save new password" })).toBeEnabled();
    expect(router.push).not.toHaveBeenCalled();
  });
});

describe("/reset-password page", () => {
  async function renderPage(user: { email?: string } | null) {
    serverAuth.getUser.mockResolvedValue({ data: { user } });
    // An async server component: render what it resolves to.
    const { ResetPasswordGate } = await import("@/components/auth/reset-password-gate");
    render(await ResetPasswordGate());
  }

  it("explains an expired or invalid link and offers a new one", async () => {
    await renderPage(null);
    expect(
      await screen.findByRole("heading", { name: "This link has expired or is invalid" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Request a new link" })).toHaveAttribute(
      "href",
      "/forgot-password",
    );
    expect(screen.queryByLabelText("New password")).toBeNull();
  });

  it("refuses the demo account", async () => {
    stubDemo();
    await renderPage({ email: "demo@example.com" });
    expect(
      await screen.findByRole("heading", { name: "The demo account's password can't be changed" }),
    ).toBeInTheDocument();
    expect(screen.queryByLabelText("New password")).toBeNull();
  });

  it("shows the form for a recovery session", async () => {
    stubDemo();
    await renderPage({ email: "driver@example.com" });
    expect(await screen.findByRole("heading", { name: "Set a new password" })).toBeInTheDocument();
    expect(screen.getByText("For driver@example.com.")).toBeInTheDocument();
    expect(screen.getByLabelText("New password")).toBeInTheDocument();
  });
});

describe("/auth/callback recovery", () => {
  async function get(query: string) {
    const { GET } = await import("@/app/auth/callback/route");
    const res = await GET(new NextRequest(`${ORIGIN}/auth/callback?${query}`));
    return new URL(res.headers.get("location")!);
  }

  it("lands a recovery code on /reset-password", async () => {
    serverAuth.exchangeCodeForSession.mockResolvedValue({ error: null });
    const to = await get("code=abc&next=%2Freset-password");
    expect(to.toString()).toBe(`${ORIGIN}/reset-password`);
  });

  it("sends a failed recovery exchange to /forgot-password, not /sign-in", async () => {
    serverAuth.exchangeCodeForSession.mockResolvedValue({
      error: { message: "code verifier missing", code: "flow_state_not_found" },
    });
    const to = await get("code=abc&next=%2Freset-password");
    expect(to.pathname).toBe("/forgot-password");
    expect(to.searchParams.get("error_code")).toBe("flow_state_not_found");
    expect(to.searchParams.get("next")).toBeNull();
    expect(recoveryErrorMessage(to.searchParams)).toBe(RECOVERY_LINK_ERROR);
  });

  it("sends an expired recovery link from Supabase to /forgot-password", async () => {
    const to = await get(
      "next=%2Freset-password&error=access_denied&error_code=otp_expired&error_description=Email+link+is+invalid+or+has+expired",
    );
    expect(to.pathname).toBe("/forgot-password");
    expect(to.searchParams.get("error_code")).toBe("otp_expired");
    expect(to.searchParams.get("error_description")).toBeNull();
    expect(serverAuth.exchangeCodeForSession).not.toHaveBeenCalled();
  });

  it("verifies a token_hash recovery link and always lands on /reset-password", async () => {
    serverAuth.verifyOtp.mockResolvedValue({ error: null });
    const to = await get("token_hash=th&type=recovery&next=%2Fgarage");
    expect(serverAuth.verifyOtp).toHaveBeenCalledWith({ type: "recovery", token_hash: "th" });
    expect(to.toString()).toBe(`${ORIGIN}/reset-password`);
  });

  it("sends a failed token_hash recovery to /forgot-password", async () => {
    serverAuth.verifyOtp.mockResolvedValue({ error: { message: "expired", code: "otp_expired" } });
    const to = await get("token_hash=th&type=recovery");
    expect(to.pathname).toBe("/forgot-password");
    expect(to.searchParams.get("error_code")).toBe("otp_expired");
  });

  it("refuses an unknown type without calling Supabase", async () => {
    const to = await get("token_hash=th&type=sms&next=%2Ftrips");
    expect(serverAuth.verifyOtp).not.toHaveBeenCalled();
    expect(to.pathname).toBe("/sign-in");
    expect(to.searchParams.get("error")).toBe("invalid_request");
  });

  it("sends a recovery redirect with nothing to verify to /forgot-password", async () => {
    const to = await get("next=%2Freset-password");
    expect(to.pathname).toBe("/forgot-password");
  });

  it("keeps a signup confirmation going to next", async () => {
    serverAuth.verifyOtp.mockResolvedValue({ error: null });
    const to = await get("token_hash=th&type=signup&next=%2Ftrips");
    expect(serverAuth.verifyOtp).toHaveBeenCalledWith({ type: "signup", token_hash: "th" });
    expect(to.toString()).toBe(`${ORIGIN}/trips`);
  });
});

describe("proxy and the recovery pages", () => {
  async function run(pathname: string, user: object | null) {
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "http://supabase.test");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY", "anon");
    proxyGetUser.mockResolvedValue({ data: { user } });
    const { proxy } = await import("@/proxy");
    return proxy(new NextRequest(`http://localhost${pathname}`));
  }

  it.each(["/forgot-password", "/forgot-password?error=x", "/reset-password"])(
    "lets a signed-out visitor open %s",
    async (path) => {
      const res = await run(path, null);
      expect(res.headers.get("location")).toBeNull();
    },
  );

  it.each(["/forgot-password", "/reset-password"])(
    "lets a signed-in (recovery) session open %s",
    async (path) => {
      const res = await run(path, { id: "u1" });
      expect(res.headers.get("location")).toBeNull();
    },
  );

  it("still sends signed-out visitors from look-alike paths to sign-in", async () => {
    const res = await run("/reset", null);
    expect(res.headers.get("location")).toBe("http://localhost/sign-in?next=%2Freset");
  });
});

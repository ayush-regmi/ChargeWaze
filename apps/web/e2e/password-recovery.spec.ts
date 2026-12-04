import { expect, test } from "@playwright/test";

import { sessionCookie } from "./support/e2e-auth.mjs";

// P7-F15: Forgot password and the reset page, against the Auth stub
// (`POST /auth/v1/recover`, `PUT /auth/v1/user`). No email is sent: the
// recovery session is the usual E2E session cookie, which is what
// /auth/callback leaves behind after a real link.

const SENT = "If an account exists for that email, we've sent a link to reset your password.";
const LINK_ERROR = "That reset link has expired or was already used. Request a new one below.";

test.describe("signed out", () => {
  test("Forgot password from sign-in sends a link through the callback", async ({
    page,
    baseURL,
  }) => {
    await page.goto("/sign-in");
    await page.getByRole("link", { name: "Forgot password?" }).click();
    await expect(page).toHaveURL(/\/forgot-password$/);
    await expect(page.getByRole("heading", { name: "Reset your password" })).toBeVisible();
    await expect(page).toHaveTitle(/Forgot password/);

    // Next keeps the sign-in page mounted (hidden) after the client
    // navigation, so only the visible field is ours.
    await page.getByLabel("Email").filter({ visible: true }).fill("driver@example.test");
    const recover = page.waitForRequest(
      (req) => req.method() === "POST" && new URL(req.url()).pathname === "/auth/v1/recover",
    );
    await page.getByRole("button", { name: "Send reset link" }).click();
    const req = await recover;
    expect(req.postDataJSON()).toMatchObject({ email: "driver@example.test" });
    expect(new URL(req.url()).searchParams.get("redirect_to")).toBe(
      `${baseURL}/auth/callback?next=%2Freset-password`,
    );
    await expect(page.getByRole("status")).toHaveText(SENT);
  });

  test("an expired link from Supabase lands on Forgot password with an explanation", async ({
    page,
  }) => {
    await page.goto(
      "/auth/callback?next=%2Freset-password&error=access_denied&error_code=otp_expired&error_description=Email+link+is+invalid+or+has+expired",
    );
    await expect(page).toHaveURL(/\/forgot-password\?error=access_denied&error_code=otp_expired$/);
    // Next's route announcer is also role="alert".
    await expect(page.getByRole("alert").filter({ hasText: LINK_ERROR })).toBeVisible();
    await expect(page.getByText("Email link is invalid")).toHaveCount(0);
  });

  test("/reset-password without a session explains and offers a new link", async ({ page }) => {
    await page.goto("/reset-password");
    // Not bounced to sign-in by the proxy.
    await expect(page).toHaveURL(/\/reset-password$/);
    await expect(
      page.getByRole("heading", { name: "This link has expired or is invalid" }),
    ).toBeVisible();
    await expect(page.getByLabel("New password", { exact: true })).toHaveCount(0);
    await page.getByRole("link", { name: "Request a new link" }).click();
    await expect(page).toHaveURL(/\/forgot-password$/);
  });

  test("Forgot password fits a phone", async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto("/forgot-password");
    await expect(page.getByRole("button", { name: "Send reset link" })).toBeVisible();
    const scrollWidth = await page.evaluate(() => document.documentElement.scrollWidth);
    expect(scrollWidth).toBeLessThanOrEqual(375);
  });
});

test.describe("recovery session", () => {
  test.beforeEach(async ({ context, baseURL }) => {
    const { name, value } = sessionCookie();
    await context.addCookies([{ name, value, url: baseURL! }]);
  });

  test("sets a new password and lands on the dashboard", async ({ page }) => {
    await page.goto("/reset-password");
    await expect(page.getByRole("heading", { name: "Set a new password" })).toBeVisible();
    await expect(page).toHaveTitle(/Reset password/);
    const field = page.getByLabel("New password", { exact: true });
    await expect(field).toHaveAttribute("placeholder", "••••••••");
    await expect(page.getByText("At least 8 characters.")).toBeVisible();

    await field.fill("a-new-password");
    await page.getByLabel("Confirm new password").fill("a-different-one");
    await page.getByRole("button", { name: "Save new password" }).click();
    await expect(page.getByText("The passwords don't match.")).toBeVisible();

    await page.getByLabel("Confirm new password").fill("a-new-password");
    const update = page.waitForRequest(
      (req) => req.method() === "PUT" && new URL(req.url()).pathname === "/auth/v1/user",
    );
    await page.getByRole("button", { name: "Save new password" }).click();
    expect((await update).postDataJSON()).toMatchObject({ password: "a-new-password" });
    await expect(page).toHaveURL(/\/dashboard$/);
  });
});

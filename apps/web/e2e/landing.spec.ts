import { expect, test } from "@playwright/test";

import { sessionCookie } from "./support/e2e-auth.mjs";

/**
 * Public landing page at / (P7-F1, P7-D7): no redirect for signed-out
 * visitors, CTAs into the auth pages, and the screenshot tabs.
 */
test.describe("landing page", () => {
  test("a signed-out visitor sees the landing page at /", async ({ page }) => {
    const response = await page.goto("/");
    expect(new URL(page.url()).pathname).toBe("/");
    expect(response?.status()).toBe(200);
    await expect(
      page.getByRole("heading", { level: 1, name: /plan ev trips around real charging/i }),
    ).toBeVisible();

    const header = page.getByRole("banner");
    await expect(header.getByRole("link", { name: "Sign in" })).toHaveAttribute("href", "/sign-in");
    await expect(header.getByRole("link", { name: "Sign up" })).toHaveAttribute("href", "/sign-up");
    await expect(page.getByRole("link", { name: "Join me" })).toHaveAttribute(
      "href",
      "https://github.com/ayush-regmi/ChargeWaze",
    );
    await expect(page.getByRole("link", { name: "Recruit me" })).toHaveAttribute(
      "href",
      "https://www.linkedin.com/in/ayush-regmi-b4729217b/",
    );
  });

  test("the dashboard's car card loads under the hero", async ({ page }) => {
    await page.goto("/");
    const car = page.getByRole("region", { name: "The dashboard" }).getByRole("img");
    await expect(car).toHaveAttribute("src", "/landing/car-light-1440.webp");
    await expect
      .poll(() => car.evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth))
      .toBeGreaterThan(0);
  });

  test("the tabs swap the app screenshot", async ({ page }) => {
    await page.goto("/");
    const shot = page.getByRole("tabpanel").getByRole("img");
    // Analytics is the first tab and selected by default.
    await expect(page.getByRole("tab").first()).toHaveText("Analytics");
    await expect(page.getByRole("tab", { name: "Analytics" })).toHaveAttribute("aria-selected", "true");
    await expect(shot).toHaveAttribute("src", "/landing/analytics-light-1440.webp");
    // The screenshot file is served (proxy matcher skips images).
    await expect
      .poll(() => shot.evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth))
      .toBeGreaterThan(0);

    await page.getByRole("tab", { name: "Trip planner" }).click();
    await expect(page.getByRole("tab", { name: "Trip planner" })).toHaveAttribute("aria-selected", "true");
    await expect(shot).toHaveAttribute("src", "/landing/planner-light-1440.webp");

    await page.getByRole("tab", { name: "Charging" }).click();
    await expect(page.getByRole("tab", { name: "Charging" })).toHaveAttribute("aria-selected", "true");
    await expect(shot).toHaveAttribute("src", "/landing/charging-light-1440.webp");
  });

  test("Start for free opens sign-up", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("link", { name: "Start for free" }).click();
    await expect(page).toHaveURL(/\/sign-up$/);
  });

  test("a signed-in user still gets the landing page, and Sign in leads to the dashboard", async ({
    context,
    page,
    baseURL,
  }) => {
    const { name, value } = sessionCookie();
    await context.addCookies([{ name, value, url: baseURL! }]);
    await page.goto("/");
    expect(new URL(page.url()).pathname).toBe("/");
    await page.getByRole("banner").getByRole("link", { name: "Sign in" }).click();
    await expect(page).toHaveURL(/\/dashboard$/);
  });

  test("app pages still redirect a signed-out visitor to sign-in", async ({ page }) => {
    await page.goto("/garage");
    await expect(page).toHaveURL(/\/sign-in\?next=%2Fgarage$/);
  });
});

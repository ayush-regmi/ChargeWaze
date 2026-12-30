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
      page.getByRole("heading", { level: 1, name: "Know where to charge on your next EV trip." }),
    ).toBeVisible();

    const header = page.getByRole("banner");
    await expect(header.getByRole("link", { name: "Sign in" })).toHaveAttribute("href", "/sign-in");
    await expect(page.getByRole("link", { name: "Sign up" })).toHaveCount(0);
    await expect(header.getByRole("link", { name: "GitHub" })).toHaveAttribute(
      "href",
      "https://github.com/ayush-regmi/ChargeWaze",
    );
    await expect(
      page.getByRole("link", { name: "I'm looking for software engineering opportunities" }),
    ).toHaveAttribute("href", "https://www.linkedin.com/in/ayush-regmi-b4729217b/");
    await expect(page.getByRole("contentinfo")).toContainText("Built by Ayush Regmi · GitHub · LinkedIn");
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
    // Trip planner is the first tab and selected by default (P7-D13).
    await expect(page.getByRole("tab")).toHaveText(["Trip planner", "Chargers", "Analytics"]);
    await expect(page.getByRole("tab", { name: "Trip planner" })).toHaveAttribute("aria-selected", "true");
    await expect(shot).toHaveAttribute("src", "/landing/planner-light-1440.webp");
    // The screenshot file is served (proxy matcher skips images).
    await expect
      .poll(() => shot.evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth))
      .toBeGreaterThan(0);

    await page.getByRole("tab", { name: "Chargers" }).click();
    await expect(page.getByRole("tab", { name: "Chargers" })).toHaveAttribute("aria-selected", "true");
    await expect(shot).toHaveAttribute("src", "/landing/charging-light-1440.webp");

    await page.getByRole("tab", { name: "Analytics" }).click();
    await expect(page.getByRole("tab", { name: "Analytics" })).toHaveAttribute("aria-selected", "true");
    await expect(shot).toHaveAttribute("src", "/landing/analytics-light-1440.webp");
  });

  test("the hero and its example trip fit a 1280x720 screen", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 720 });
    await page.goto("/");
    const example = page.getByRole("figure", { name: /Washington, DC to New York, NY/ });
    await expect(example).toContainText("1 stop");
    const box = await example.boundingBox();
    expect(box!.y + box!.height).toBeLessThanOrEqual(720);
  });

  test("phones get a readable crop and a link to the full screenshot", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/");
    const shot = page.getByRole("tabpanel").getByRole("img");
    await expect
      .poll(() => shot.evaluate((img: HTMLImageElement) => img.currentSrc))
      .toMatch(/\/landing\/planner-light-phone-(780|1170)\.webp$/);
    await expect(
      page.getByRole("tabpanel").getByRole("link", { name: "Open the full screenshot" }),
    ).toHaveAttribute("href", "/landing/planner-light-2880.webp");
    // No sideways scrolling, and the long opportunities button wraps inside the screen.
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
    const jobs = await page
      .getByRole("link", { name: "I'm looking for software engineering opportunities" })
      .boundingBox();
    expect(jobs!.x).toBeGreaterThanOrEqual(0);
    expect(jobs!.x + jobs!.width).toBeLessThanOrEqual(390);
  });

  test("View sample trip opens the sample trip without waiting for the demo", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("button", { name: "Explore demo" })).toBeVisible();
    await page.getByRole("link", { name: "View sample trip" }).click();
    await expect(page).toHaveURL(/\/sample-trip$/);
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

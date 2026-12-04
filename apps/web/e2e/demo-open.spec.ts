import { expect, test, type Page } from "@playwright/test";

import { API_URL } from "./support/e2e-servers";

/**
 * Opening the public demo (P7-F16). A fresh, signed-out visitor clicks the
 * demo button, the Auth stub signs them in as `E2E_DEMO_USER`, and the
 * button waits for the API's /health before opening the Dashboard. The slow
 * and failing paths delay or refuse /health in the browser; the sample trip
 * opens signed out with the API unreachable.
 */

const HEALTH = `${API_URL}/health`;

/**
 * Opens `path` and waits for the demo button's wake-up call to /health,
 * which it sends once it has hydrated, so a click after this does something.
 */
async function openHydrated(page: Page, path: string) {
  const woke = page.waitForRequest(HEALTH);
  await page.goto(path);
  await woke;
}

/** The demo user has no car, so a loaded Dashboard is the empty state. */
async function expectDashboard(page: Page) {
  await expect(page).toHaveURL(/\/dashboard$/);
  await expect(page.getByRole("heading", { name: "No vehicle connected" })).toBeVisible();
  await expect(page.getByTestId("demo-banner")).toBeVisible();
}

test.describe("opening the demo", () => {
  test("Get a demo on the landing page opens the Dashboard", async ({ page }) => {
    // The API starts waking as soon as the page loads, before any click.
    await openHydrated(page, "/");
    await page.getByRole("button", { name: "Get a demo" }).click();
    await expectDashboard(page);
  });

  test("Explore the demo on sign-in opens the Dashboard", async ({ page }) => {
    await openHydrated(page, "/sign-in");
    await page.getByRole("button", { name: "Explore the demo" }).click();
    await expectDashboard(page);
  });

  test("a slow API offers the sample trip, then still opens the Dashboard", async ({ page }) => {
    // A cold start: /health takes 12 s to answer.
    await page.route(HEALTH, async (route) => {
      await new Promise((resolve) => setTimeout(resolve, 12_000));
      await route.continue();
    });
    await openHydrated(page, "/");
    await page.getByRole("button", { name: "Get a demo" }).click();
    await expect(page.getByRole("button", { name: "Opening the demo…" })).toBeDisabled();
    await expect(page.getByText(/^Still opening/)).toBeVisible({ timeout: 11_000 });
    await expect(page.getByRole("link", { name: "View sample trip" })).toHaveAttribute(
      "href",
      "/sample-trip",
    );
    await expectDashboard(page);
  });

  test("an API that never wakes ends in Try again and the sample trip", async ({ page }) => {
    await page.clock.install();
    let healthy = false;
    await page.route(HEALTH, (route) =>
      healthy ? route.continue() : route.fulfill({ status: 503, body: "waking" }),
    );
    await openHydrated(page, "/sign-in");
    await page.getByRole("button", { name: "Explore the demo" }).click();
    await expect(page.getByRole("button", { name: "Opening the demo…" })).toBeDisabled();

    await page.clock.fastForward(8_000);
    await expect(page.getByRole("link", { name: "View sample trip" })).toBeVisible();
    await page.clock.fastForward(90_000);

    await expect(page.getByText("The demo took too long to open.")).toBeVisible();
    await expect(page.getByRole("link", { name: "View sample trip" })).toBeVisible();
    await expect(page).toHaveURL(/\/sign-in/);

    // The API wakes up; Try again opens the Dashboard.
    healthy = true;
    await page.getByRole("button", { name: "Try again" }).click();
    await page.clock.fastForward(5_000);
    await expectDashboard(page);
  });

  test("View sample trip opens after a timeout", async ({ page }) => {
    await page.clock.install();
    await page.route(HEALTH, (route) => route.fulfill({ status: 503, body: "waking" }));
    await openHydrated(page, "/");
    await page.getByRole("button", { name: "Get a demo" }).click();
    await page.clock.fastForward(90_000);
    await expect(page.getByText("The demo took too long to open.")).toBeVisible();

    await page.getByRole("link", { name: "View sample trip" }).click();
    await expect(page).toHaveURL(/\/sample-trip$/);
    await expect(
      page.getByRole("heading", { level: 1, name: "Washington, DC to New York, NY" }),
    ).toBeVisible();
  });
});

test.describe("sample trip", () => {
  test("opens signed out with the API unreachable", async ({ page }) => {
    const apiCalls: string[] = [];
    await page.route(`${API_URL}/**`, (route) => {
      apiCalls.push(route.request().url());
      return route.abort();
    });
    const response = await page.goto("/sample-trip");
    expect(response?.status()).toBe(200);
    await expect(page).toHaveURL(/\/sample-trip$/);
    await expect(page).toHaveTitle("Sample trip · ChargeWaze");

    await expect(
      page.getByRole("heading", { level: 1, name: "Washington, DC to New York, NY" }),
    ).toBeVisible();
    await expect(
      page.getByRole("heading", { name: "2 charging stops · arrive with 15%" }),
    ).toBeVisible();
    await expect(page.getByText("Aberdeen, MD - Tesla Supercharger")).toBeVisible();
    await expect(page.getByText("Walt Whitman Service Plaza")).toBeVisible();
    await expect(page.getByText("Arrive with 15%", { exact: true })).toBeVisible();
    const shot = page.locator('img[data-theme-image="light"]');
    await expect
      .poll(() => shot.evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth))
      .toBeGreaterThan(0);

    // The only API call is the live-demo button's wake-up, not the page.
    expect(apiCalls.every((url) => url === HEALTH)).toBe(true);
  });
});

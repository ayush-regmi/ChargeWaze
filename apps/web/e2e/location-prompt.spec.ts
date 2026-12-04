import { expect, test, type BrowserContext, type Page } from "@playwright/test";

import { sessionCookie } from "./support/e2e-auth.mjs";

/**
 * The in-app location ask (P7-F19, `components/places/use-my-location.tsx`)
 * on the two pages that use location, in a real browser:
 * - not decided yet: a short explanation with Allow location / Not now;
 * - allowed: no ask, the page just uses the location (auto-location.spec.ts);
 * - blocked: how to turn it back on, dismissed once and remembered.
 *
 * Positions are Washington, DC only (privacy rule for this phase).
 */

const DC = { latitude: 38.907_192, longitude: -77.036_871 };

async function signIn(context: BrowserContext, baseURL: string) {
  const { name, value } = sessionCookie();
  await context.addCookies([{ name, value, url: baseURL }]);
}

/**
 * Makes the Permissions API report `state` for geolocation, whatever the
 * context's real grant is. Playwright can grant geolocation but can't put a
 * page in the browser's "ask" or "blocked" state with a working position, so
 * this stands in for those (as Safari does, reporting "prompt" every visit).
 */
async function reportPermission(page: Page, state: PermissionState) {
  await page.addInitScript((reported) => {
    const query = navigator.permissions.query.bind(navigator.permissions);
    navigator.permissions.query = (descriptor: PermissionDescriptor) =>
      descriptor.name === "geolocation"
        ? Promise.resolve({
            state: reported,
            addEventListener() {},
            removeEventListener() {},
          } as unknown as PermissionStatus)
        : query(descriptor);
  }, state);
}

const ask = (page: Page) => page.getByRole("region", { name: "Location access" });

test.beforeEach(async ({ context, baseURL }) => {
  await signIn(context, baseURL!);
});

test.describe("not decided yet", () => {
  test("Chargers explains, and Allow location searches near the user", async ({
    page,
    context,
  }) => {
    await context.grantPermissions(["geolocation"]);
    await context.setGeolocation(DC);
    await reportPermission(page, "prompt");

    await page.goto("/charging");
    await expect(ask(page)).toHaveAttribute("data-hint", "ask");
    await expect(ask(page)).toContainText("Use your location?");
    // Nothing was read on load.
    await expect(page).not.toHaveURL(/lat=/);

    await ask(page).getByRole("button", { name: "Allow location" }).click();
    await expect(page).toHaveURL(/lat=38\.907&lon=-77\.037/);
    await expect(ask(page)).toHaveCount(0);

    // It worked once: the next page doesn't ask again.
    await page.goto("/trips");
    await expect(page.getByRole("button", { name: "Start from my location" })).toBeVisible();
    await expect(ask(page)).toHaveCount(0);
  });

  test("Not now is remembered across pages", async ({ page }) => {
    await page.goto("/trips");
    await expect(ask(page)).toBeVisible();
    await ask(page).getByRole("button", { name: "Not now" }).click();
    await expect(ask(page)).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Start from my location" })).toBeVisible();

    await page.goto("/charging");
    await expect(page.getByRole("button", { name: "Use my location" })).toBeVisible();
    await expect(ask(page)).toHaveCount(0);
  });
});

test.describe("allowed", () => {
  test.use({ geolocation: DC, permissions: ["geolocation"] });

  test("no ask; the planner starts from the user's location", async ({ page }) => {
    await page.goto("/trips");
    await expect(page.getByRole("combobox", { name: "From" })).toHaveValue("My location");
    await expect(page).toHaveURL(/from_lat=38\.907&from_lon=-77\.037/);
    await expect(ask(page)).toHaveCount(0);
  });
});

test.describe("blocked", () => {
  test("explains how to turn it back on, once", async ({ page }) => {
    await reportPermission(page, "denied");
    await page.goto("/charging");
    await expect(ask(page)).toHaveAttribute("data-hint", "blocked");
    await expect(ask(page)).toContainText("site settings");
    await ask(page).getByRole("button", { name: "Got it" }).click();
    await expect(ask(page)).toHaveCount(0);

    await page.reload();
    await expect(page.getByRole("button", { name: "Use my location" })).toBeVisible();
    await expect(ask(page)).toHaveCount(0);
  });

  test("refusing the browser's prompt shows the same help", async ({ page }) => {
    // No grant: Playwright's browser refuses the position request.
    await page.goto("/charging");
    await ask(page).getByRole("button", { name: "Allow location" }).click();
    await expect(ask(page)).toHaveAttribute("data-hint", "blocked");
    await expect(page).not.toHaveURL(/lat=/);
  });
});

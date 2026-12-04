import { expect, test, type BrowserContext } from "@playwright/test";

import { sessionCookie } from "./support/e2e-auth.mjs";

/**
 * Browser location by default (ADR 0013) in a real browser: with location
 * already allowed, Charging and the Trip Planner start from it (rounded to
 * 3 decimals); without that permission, nothing asks for it on load.
 *
 * The provider stub has no AFDC "nearest" fixture, so this checks what the
 * page asks for (the URL and the From box), not the stations that come back.
 */

const HERE = { latitude: 39.414_321, longitude: -77.410_987 };

async function signIn(context: BrowserContext, baseURL: string) {
  const { name, value } = sessionCookie();
  await context.addCookies([{ name, value, url: baseURL }]);
}

test.beforeEach(async ({ context, baseURL }) => {
  await signIn(context, baseURL!);
});

test.describe("location already allowed", () => {
  test.use({ geolocation: HERE, permissions: ["geolocation"] });

  test("Charging opens near the user, rounded, with no extra Back step", async ({ page }) => {
    await page.goto("/charging");
    await expect(page).toHaveURL(/lat=39\.414&lon=-77\.411/);
    await expect(page.getByRole("combobox", { name: "Search near" })).toHaveValue("My location");
  });

  test("the planner starts from the user's location", async ({ page }) => {
    await page.goto("/trips");
    await expect(page.getByRole("combobox", { name: "From" })).toHaveValue("My location");
    await expect(page).toHaveURL(/from_lat=39\.414&from_lon=-77\.411/);
  });

  test("a searched place isn't replaced", async ({ page }) => {
    await page.goto("/charging?lat=40.1&lon=-76.9&place=Lancaster");
    await expect(page.getByRole("combobox", { name: "Search near" })).toHaveValue("Lancaster");
    await page.waitForTimeout(500);
    await expect(page).toHaveURL(/lat=40\.1&lon=-76\.9/);
  });
});

test("without permission, nothing asks for location on load", async ({ page }) => {
  await page.goto("/charging");
  await expect(page.getByText(/Search for a place or use your location/)).toBeVisible();
  await page.waitForTimeout(500);
  await expect(page).not.toHaveURL(/lat=/);
  // The in-app ask (P7-F19) waits for a click; see location-prompt.spec.ts.
  await expect(page.getByRole("button", { name: "Allow location" })).toBeVisible();
});

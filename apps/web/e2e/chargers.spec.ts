import { expect, test, type BrowserContext, type Page } from "@playwright/test";

import { splitStationName } from "../lib/station-name";

import { sessionCookie } from "./support/e2e-auth.mjs";

/**
 * Chargers and the station page (phase7_plan.md P7-F18), against the
 * provider stub's AFDC "nearest" fixture for Frederick, MD and a hand-made
 * local Mapbox route:
 * - opening a charger from the list and coming back (browser Back, or the
 *   page's own Back link) returns to the same search: place, filters, list;
 * - the station page draws the drive from an already-allowed location, and
 *   without that permission offers "Use my location".
 *
 * The suite runs without a Mapbox public token, so the map itself shows "Map
 * unavailable"; the camera kept across Back is covered by Vitest
 * (tests/map-camera.test.tsx), which reproduces the hidden-<Activity> remount.
 */

const HERE = { latitude: 39.414_321, longitude: -77.410_987 };
const SEARCH = "/charging?lat=39.414&lon=-77.411&place=Frederick&level=any&min_kw=any";

async function signIn(context: BrowserContext, baseURL: string) {
  const { name, value } = sessionCookie();
  await context.addCookies([{ name, value, url: baseURL }]);
}

test.beforeEach(async ({ context, baseURL }) => {
  await signIn(context, baseURL!);
});

const chargers = (page: Page) => page.getByRole("region", { name: "Chargers" });

async function openSearch(page: Page) {
  await page.goto(SEARCH);
  await expect(page.getByRole("heading", { level: 1, name: "Chargers" })).toBeVisible();
  const cards = chargers(page).getByRole("article");
  await expect(cards.first()).toBeVisible();
  return {
    names: await cards.evaluateAll((els) => els.map((e) => e.getAttribute("aria-label"))),
    status: (await chargers(page).getByRole("status").textContent())!,
  };
}

async function expectSameSearch(page: Page, before: { names: (string | null)[]; status: string }) {
  await expect(page).toHaveURL(SEARCH);
  await expect(page.getByRole("combobox", { name: "Search near" })).toHaveValue("Frederick");
  await expect(chargers(page).getByRole("status")).toHaveText(before.status);
  await expect
    .poll(() =>
      chargers(page)
        .getByRole("article")
        .evaluateAll((els) => els.map((e) => e.getAttribute("aria-label"))),
    )
    .toEqual(before.names);
  await expect(page.getByTestId("map-pane-map")).toBeVisible();
}

test("Back from a charger returns to the same search", async ({ page }) => {
  const before = await openSearch(page);
  expect(before.status).toMatch(/^\d+ chargers? near Frederick/);

  const first = chargers(page).getByRole("article").first();
  const name = (await first.getAttribute("aria-label"))!;
  // Cards and the station heading show the short name (P7-F20); the article keeps the full one.
  const title = splitStationName(name)!.title;
  await first.getByRole("link", { name: title, exact: true }).click();
  await expect(page.getByRole("heading", { level: 1, name: title, exact: true })).toBeVisible();

  await page.goBack();
  await expectSameSearch(page, before);

  // The page's own link does the same.
  await chargers(page)
    .getByRole("article")
    .first()
    .getByRole("link", { name: title, exact: true })
    .click();
  await expect(page.getByRole("heading", { level: 1, name: title, exact: true })).toBeVisible();
  await page.getByRole("link", { name: "← Back to Chargers" }).click();
  await expectSameSearch(page, before);
});

test("cards say which connectors match the filters", async ({ page }) => {
  // The defaults: DC fast, 150 kW or more. A station is listed when its best
  // connector qualifies, so the card names that connector.
  await page.goto("/charging?lat=39.414&lon=-77.411&place=Frederick&connector=any");
  const match = chargers(page).getByTestId("station-match").first();
  await expect(match).toHaveText(/^Matches your filters · .+ ports?, (up to )?\d+ kW$/);
});

test.describe("station page directions", () => {
  test("without location permission: the charger alone, and the location ask", async ({
    page,
  }) => {
    await openSearch(page);
    await chargers(page).getByRole("article").first().getByRole("link").first().click();
    const directions = page.getByRole("region", { name: "Directions" });
    await expect(directions.getByRole("status").first()).toHaveText(
      "Use your location to see the drive to this charger.",
    );
    // Permission not decided yet: #115's ask card replaces the "Use my location" button.
    const ask = directions.getByRole("region", { name: "Location access" });
    await expect(ask.getByRole("button", { name: "Allow location" })).toBeVisible();
    await expect(ask.getByRole("button", { name: "Not now" })).toBeVisible();
    await expect(directions.getByRole("button", { name: "Use my location" })).toHaveCount(0);
    // The open-in-maps handoff stays.
    await expect(directions.getByRole("link", { name: "Open in Google Maps" })).toBeVisible();
    await expect(directions.getByRole("link", { name: "Open in Apple Maps" })).toBeVisible();
  });

  test.describe("with location already allowed", () => {
    test.use({ geolocation: HERE, permissions: ["geolocation"] });

    test("draws the drive from the user's location", async ({ page }) => {
      await page.goto(SEARCH);
      const card = chargers(page).getByRole("article", { name: "POTOMAC EDISON MAX KEHNE DC1" });
      await card.getByRole("link").first().click();
      const directions = page.getByRole("region", { name: "Directions" });
      await expect(directions.getByRole("status").first()).toHaveText(
        "7 min · 1.5 mi drive from your location",
      );
      await expect(directions.getByRole("button", { name: "Use my location" })).toHaveCount(0);
    });
  });
});

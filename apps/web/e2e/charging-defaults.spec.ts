import { expect, test, type BrowserContext, type Page } from "@playwright/test";

import { sessionCookie } from "./support/e2e-auth.mjs";

/**
 * Charging page polish (phase7_plan.md P7-F4): the default filters (DC fast,
 * 150 kW or more, 10 mi), an explicit URL value beating each default, an
 * opened filter (`level=any`) surviving a reload, and the map pane: the map
 * stays in view, full height, while the list scrolls.
 *
 * This checks the controls, the URL and the layout, not the stations that
 * come back (the stub's AFDC "nearest" fixture ignores the filters).
 */

const PLACE = "lat=39.414&lon=-77.411&place=Frederick";

async function signIn(context: BrowserContext, baseURL: string) {
  const { name, value } = sessionCookie();
  await context.addCookies([{ name, value, url: baseURL }]);
}

test.beforeEach(async ({ context, baseURL }) => {
  await signIn(context, baseURL!);
});

const filters = (page: Page) => page.getByRole("form", { name: "Station filters" });

test("opens with the default filters, still changeable", async ({ page }) => {
  await page.goto(`/charging?${PLACE}`);
  const form = filters(page);
  await expect(form.getByLabel("Network")).toHaveValue("");
  await expect(form.getByLabel("Charging level")).toHaveValue("dc_fast");
  await expect(form.getByLabel("Minimum power")).toHaveValue("150");
  await expect(form.getByLabel("Radius").locator("option:checked")).toHaveText("10 mi");

  // "All levels" sticks: it's written to the URL and survives a reload.
  await form.getByLabel("Charging level").selectOption({ label: "All levels" });
  await expect(page).toHaveURL(/[?&]level=any/);
  await page.reload();
  await expect(filters(page).getByLabel("Charging level")).toHaveValue("");
  await expect(filters(page).getByLabel("Minimum power")).toHaveValue("150");

  // Back to the default: the URL drops it again.
  await filters(page).getByLabel("Charging level").selectOption({ label: "DC fast" });
  await expect(page).not.toHaveURL(/[?&]level=/);
});

test("an explicit URL value beats each default", async ({ page }) => {
  await page.goto(`/charging?${PLACE}&level=level2&min_kw=any&radius=40.23`);
  const form = filters(page);
  await expect(form.getByLabel("Charging level")).toHaveValue("level2");
  await expect(form.getByLabel("Minimum power")).toHaveValue("");
  await expect(form.getByLabel("Radius").locator("option:checked")).toHaveText("25 mi");
});

test("the map stays in view at full height while the list scrolls", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(`/charging?${PLACE}`);
  const map = page.getByTestId("map-pane-map");
  await expect(map).toBeVisible();
  await expect(page.getByTestId("map-pane").getByRole("region", { name: "Chargers" })).toBeVisible();

  // Make the page long enough to scroll, as a long station list does. Use a
  // stylesheet, not an element added to the list. The server-rendered page is
  // visible before React hydrates it, and an extra element in React's tree at
  // that point is a hydration mismatch: React re-renders the tree without it,
  // the page shrinks back and the scroll clamps (the CI flake). React leaves
  // <style> tags in <head> alone, so this holds whenever hydration lands.
  await page.addStyleTag({
    content: '[data-testid="map-pane"] [aria-label="Chargers"] { min-height: 2000px; }',
  });
  await page.mouse.wheel(0, 1500);
  await expect
    .poll(async () => {
      const box = await map.boundingBox();
      return box ? { top: Math.round(box.y), height: Math.round(box.height) } : null;
    })
    .toEqual({ top: 24, height: 900 - 48 });
});

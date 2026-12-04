import { expect, test } from "@playwright/test";

// P7-F2: the sign-in / sign-up pages. Form on the left; from `lg` (1024 px) up,
// a narrow panel on the right with a phone screenshot of one app screen
// (sign-up: Charging, sign-in: Trip planner). Form only on phones.
const SCREENS = [
  { path: "/sign-in", shot: "planner" },
  { path: "/sign-up", shot: "charging" },
] as const;

for (const { path, shot } of SCREENS) {
  test.describe(`${path} layout`, () => {
    test(`shows the ${shot} phone screenshot beside the form on desktop`, async ({ page }) => {
      await page.setViewportSize({ width: 1440, height: 900 });
      await page.goto(path);
      const showcase = page.getByTestId("auth-showcase");
      await expect(showcase).toBeVisible();
      // Light theme by default (ADR 0014): the light screenshot is the one drawn.
      const light = showcase.locator('img[data-shot="light"]');
      await expect(light).toBeVisible();
      await expect(light).toHaveAttribute("src", new RegExp(`/auth/${shot}-light-`));
      await expect(showcase.locator('img[data-shot="dark"]')).toBeHidden();
      await expect
        .poll(() => light.evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth > 0))
        .toBe(true);
      // The phone fits the viewport (no page scroll for the panel).
      const shotBox = await light.boundingBox();
      expect(shotBox && shotBox.y + shotBox.height <= 900).toBe(true);
      // Form column left, screenshot right.
      const form = await page.locator("form").boundingBox();
      const panel = await showcase.boundingBox();
      expect(form && panel && form.x + form.width <= panel.x).toBe(true);
      // The panel is narrow: the form column gets more room than the showcase.
      const column = await page.locator("main").boundingBox();
      expect(column && panel && column.width > panel.width).toBe(true);
    });

    test("hides the screenshot on a phone", async ({ page }) => {
      await page.setViewportSize({ width: 375, height: 812 });
      await page.goto(path);
      await expect(page.locator("form")).toBeVisible();
      await expect(page.getByTestId("auth-showcase")).toBeHidden();
      const scrollWidth = await page.evaluate(() => document.documentElement.scrollWidth);
      expect(scrollWidth).toBeLessThanOrEqual(375);
    });
  });
}

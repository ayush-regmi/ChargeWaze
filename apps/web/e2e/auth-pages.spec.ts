import { expect, test } from "@playwright/test";

// P7-F2: the sign-in / sign-up layout. Form on the left, a Charging screenshot
// on the right from `lg` (1024 px) up; form only on phones.
for (const path of ["/sign-in", "/sign-up"]) {
  test.describe(`${path} layout`, () => {
    test("shows the Charging screenshot beside the form on desktop", async ({ page }) => {
      await page.setViewportSize({ width: 1440, height: 900 });
      await page.goto(path);
      const showcase = page.getByTestId("auth-showcase");
      await expect(showcase).toBeVisible();
      // Light theme by default (ADR 0014): the light screenshot is the one drawn.
      const light = showcase.locator('img[data-shot="light"]');
      await expect(light).toBeVisible();
      await expect(showcase.locator('img[data-shot="dark"]')).toBeHidden();
      await expect
        .poll(() => light.evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth > 0))
        .toBe(true);
      // Form column left, screenshot right.
      const form = await page.locator("form").boundingBox();
      const panel = await showcase.boundingBox();
      expect(form && panel && form.x + form.width <= panel.x).toBe(true);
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

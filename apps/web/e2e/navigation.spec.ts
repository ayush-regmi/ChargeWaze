import { expect, test, type Page } from "@playwright/test";

import { sessionCookie } from "./support/e2e-auth.mjs";

/**
 * App shell and navigation (P7-F13): the Trips group in the sidebar, the
 * phone tab bar and Trips sub-navigation, browser tab titles, and the plain
 * app background. Needs no seeded data: every page here renders its empty
 * state for a user with no car.
 */

test.describe("signed out", () => {
  test("auth pages have their own tab titles and keep the grid background", async ({ page }) => {
    await page.goto("/sign-in");
    await expect(page).toHaveTitle("Sign in · ChargeWaze");
    await expect(page.locator(".bg-grid").first()).toBeVisible();
    await page.goto("/sign-up");
    await expect(page).toHaveTitle("Sign up · ChargeWaze");
    const description = page.locator('meta[name="description"]');
    await expect(description).toHaveAttribute("content", /^Plan EV road trips/);
  });

  test("the landing page title isn't templated twice", async ({ page }) => {
    await page.goto("/");
    await expect(page).toHaveTitle("ChargeWaze: plan EV trips around real charging");
  });
});

test.describe("signed in", () => {
  test.beforeEach(async ({ context, baseURL }) => {
    const { name, value } = sessionCookie();
    await context.addCookies([{ name, value, url: baseURL! }]);
    // `next dev` pins its dev-tools badge to the bottom-left corner, over the
    // sidebar's Profile link and the first phone tabs; hide it so clicks land.
    await context.addInitScript(() => {
      addEventListener("DOMContentLoaded", () => {
        const style = document.createElement("style");
        style.textContent = "nextjs-portal { display: none !important; }";
        document.head.append(style);
      });
    });
  });

  test("desktop sidebar: Trips group, current page and tab titles", async ({ page }) => {
    test.slow(); // Seven pages, each compiled on first visit under `next dev`.
    await page.goto("/dashboard");
    await expect(page).toHaveTitle("Dashboard · ChargeWaze");
    const primary = page.getByRole("navigation", { name: "Primary" });
    const trips = primary.getByRole("list", { name: "Trips" });
    await expect(trips.getByRole("link")).toHaveText(["Plan a trip", "Saved plans", "Drive history"]);

    // The shell's content column has no grid behind it.
    await expect(page.locator("main").locator("xpath=..")).not.toHaveClass(/bg-grid/);

    const visits: [string, string, string][] = [
      ["Plan a trip", "/trips", "Trip planner · ChargeWaze"],
      ["Saved plans", "/trips/saved", "Saved plans · ChargeWaze"],
      ["Drive history", "/trips/history", "Drive history · ChargeWaze"],
      ["Chargers", "/charging", "Chargers · ChargeWaze"],
      ["Garage", "/garage", "Garage · ChargeWaze"],
      ["Analytics", "/analytics", "Analytics · ChargeWaze"],
      ["Profile", "/profile", "Profile · ChargeWaze"],
    ];
    for (const [label, path, title] of visits) {
      await primary.getByRole("link", { name: label, exact: true }).click();
      await expect(page).toHaveURL(new RegExp(`${path}(\\?.*)?$`));
      await expect(page).toHaveTitle(title);
      await expect(primary.locator('[aria-current="page"]')).toHaveText(label);
    }
  });

  test.describe("phone, 375 px", () => {
    test.use({ viewport: { width: 375, height: 812 } });

    async function tabLabels(page: Page) {
      return page.getByRole("navigation", { name: "Primary" }).locator("[data-nav-label]:visible");
    }

    /** Every tab label is fully shown (not cut) and inside its own tab. */
    async function expectLabelsFit(page: Page) {
      const fits = await (await tabLabels(page)).evaluateAll((labels) =>
        labels.map((label) => {
          const tab = label.closest("a")!.getBoundingClientRect();
          const box = label.getBoundingClientRect();
          return {
            text: label.textContent,
            cut: label.scrollWidth > label.clientWidth,
            inside: box.left >= tab.left - 0.5 && box.right <= tab.right + 0.5,
          };
        }),
      );
      for (const f of fits) expect(f, f.text ?? "").toMatchObject({ cut: false, inside: true });
    }

    test("tab bar: five readable tabs, Profile in the top bar, Trips sub-navigation", async ({
      page,
    }) => {
      await page.goto("/dashboard");
      const labels = await tabLabels(page);
      await expect(labels).toHaveText(["Dashboard", "Trips", "Chargers", "Garage", "Analytics"]);
      const sizes = await labels.evaluateAll((els) =>
        els.map((el) => parseFloat(getComputedStyle(el).fontSize)),
      );
      expect(Math.min(...sizes)).toBeGreaterThanOrEqual(12);
      await expectLabelsFit(page);

      await page.getByRole("banner").getByRole("link", { name: "Profile" }).click();
      await expect(page).toHaveURL(/\/profile$/);

      await page.getByRole("navigation", { name: "Primary" }).getByRole("link", { name: "Trips" }).click();
      await expect(page).toHaveURL(/\/trips\/saved$/);
      const sub = page.getByRole("navigation", { name: "Trips" });
      await expect(sub.locator('[aria-current="page"]')).toHaveText("Saved plans");
      await sub.getByRole("link", { name: "Drive history" }).click();
      await expect(page.getByRole("heading", { level: 1, name: "Drive history" })).toBeVisible();
      await sub.getByRole("link", { name: "Plan a trip" }).click();
      await expect(page).toHaveURL(/\/trips$/);
      await expect(
        page.getByRole("navigation", { name: "Primary" }).getByRole("link", { name: "Trips" }),
      ).toHaveAttribute("aria-current", "page");
    });

    for (const [percent, px, dashboard] of [
      [125, 15, "Dashboard"],
      [150, 18, "Home"],
    ] as const) {
      test(`tab labels still fit with ${percent}% text`, async ({ page }) => {
        await page.goto("/dashboard");
        await page.addStyleTag({ content: `html { font-size: ${percent}% !important; }` });
        const labels = await tabLabels(page);
        await expect(labels).toHaveText([dashboard, "Trips", "Chargers", "Garage", "Analytics"]);
        const sizes = await labels.evaluateAll((els) =>
          els.map((el) => parseFloat(getComputedStyle(el).fontSize)),
        );
        expect(Math.min(...sizes)).toBe(px);
        await expectLabelsFit(page);
      });
    }
  });
});

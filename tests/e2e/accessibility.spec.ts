import { randomInt, randomUUID } from "node:crypto";
import AxeBuilder from "@axe-core/playwright";
import { expect, type Page, test } from "@playwright/test";

/** What a page must pass: no serious or critical axe violations, and nothing wider than a 375 px screen. */
async function expectAccessibleAndFitting(page: Page, path: string) {
  await page.goto(path);
  await expect(page.locator("h1").first()).toBeVisible();
  await page.waitForLoadState("networkidle");

  const { violations } = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa"]).analyze();
  const serious = violations.filter((v) => v.impact === "serious" || v.impact === "critical");
  expect(
    serious.map((v) => `${v.id}: ${v.help} (${v.nodes.map((n) => n.target.join(" ")).join(" | ")})`),
    `Accessibility violations on ${path}`,
  ).toEqual([]);

  const overflow = await page.locator("html").evaluate((html) => html.scrollWidth - html.clientWidth);
  expect(overflow, `${path} scrolls sideways by ${overflow}px`).toBeLessThanOrEqual(0);
}

test.describe("every page", () => {
  test.use({ viewport: { width: 375, height: 812 } });

  test.beforeEach(async ({ page }) => {
    await page.setExtraHTTPHeaders({
      "X-Forwarded-For": `10.${randomInt(256)}.${randomInt(256)}.${randomInt(256)}`,
    });
  });

  test("passes the accessibility check and fits a 375 px screen, signed out", async ({ page }) => {
    for (const path of ["/", "/app/log-in", "/app/sign-up", "/app/no-such-page"]) {
      await expectAccessibleAndFitting(page, path);
    }
    await page.route("**/api/demo", (route) =>
      route.fulfill({ status: 429, json: { error: { code: "demo_busy", message: "Demo is busy, try again later." } } }),
    );
    await expectAccessibleAndFitting(page, "/app/demo");
  });

  test("passes the accessibility check and fits a 375 px screen, as an Admin", async ({ page }) => {
    test.setTimeout(90_000); // it visits a dozen pages
    await page.goto("/app/demo");
    await expect(page.getByRole("heading", { name: "Dashboard" })).toBeVisible();
    const products: { id: string }[] = await (await page.request.get("/api/products")).json();
    const id = products[0]!.id;

    for (const path of [
      "/app/",
      "/app/products",
      "/app/products/new",
      "/app/products/archived",
      "/app/products/import",
      `/app/products/${id}`,
      `/app/products/${id}/edit`,
      `/app/products/${id}/record`,
      "/app/record",
      "/app/history",
      "/app/users",
      "/app/settings",
      `/app/products/${randomUUID()}`,
    ]) {
      await expectAccessibleAndFitting(page, path);
    }
  });

  test("passes the accessibility check and fits a 375 px screen, for Staff changing a temporary password", async ({
    page,
  }) => {
    await page.goto("/app/demo");
    await expect(page.getByRole("heading", { name: "Dashboard" })).toBeVisible();
    const staffEmail = `staff-${randomUUID().slice(0, 8)}@freeflow.test`;
    const created = await page.request.post("/api/users", {
      data: { name: "Sam Walker", email: staffEmail, temporaryPassword: "temporary password" },
    });
    expect(created.status()).toBe(201);
    await page.request.delete("/api/session");
    const loggedIn = await page.request.post("/api/session", {
      data: { email: staffEmail, password: "temporary password" },
    });
    expect(loggedIn.status()).toBe(204);

    await expectAccessibleAndFitting(page, "/app/change-password");
    await page.request.post("/api/me/password", {
      data: { currentPassword: "temporary password", newPassword: "sam own password" },
    });
    await expectAccessibleAndFitting(page, "/app/");
    await expectAccessibleAndFitting(page, "/app/products");
  });
});

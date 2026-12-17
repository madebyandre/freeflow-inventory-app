import { randomInt, randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";
import { signUp } from "./support.js";

test.beforeEach(async ({ page }) => {
  // Each run looks like a new visitor, so the per-address demo limit never trips.
  await page.setExtraHTTPHeaders({
    "X-Forwarded-For": `10.${randomInt(256)}.${randomInt(256)}.${randomInt(256)}`,
  });
});

test("Try the demo opens a filled-in dashboard, with a way to sign up", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("link", { name: "Try the demo" }).click();

  await expect(page).toHaveURL(/\/app\/?$/);
  await expect(page.getByRole("heading", { name: "Dashboard" })).toBeVisible();
  await expect(page.getByRole("list", { name: "Low Stock" }).getByRole("listitem").first()).toBeVisible();
  await expect(page.getByRole("list", { name: "Dead Stock" }).getByRole("listitem").first()).toBeVisible();
  await expect(page.getByRole("region", { name: "Margin" }).getByText("Sold below cost").first()).toBeVisible();

  const banner = page.getByRole("complementary", { name: "Demo" });
  await expect(banner).toContainText("You're in a demo");
  await banner.getByRole("link", { name: "Sign up" }).click();
  await expect(page.getByRole("heading", { name: "Create your account" })).toBeVisible();

  // Signing up leaves the demo behind.
  const id = randomUUID().slice(0, 8);
  await signUp(page, `demo-leaver-${id}@freeflow.test`, `Own Shop ${id}`);
  await expect(page.getByRole("heading", { name: "Dashboard" })).toBeVisible();
  await expect(page.getByRole("complementary", { name: "Demo" })).toHaveCount(0);
});

test("a refused demo says it's busy and offers sign-up", async ({ page }) => {
  await page.route("**/api/demo", (route) =>
    route.fulfill({ status: 429, json: { error: { code: "demo_busy", message: "Demo is busy, try again later." } } }),
  );

  await page.goto("/app/demo");

  await expect(page.getByText("Demo is busy, try again later.")).toBeVisible();
  await expect(page.getByRole("link", { name: "Create an account" })).toBeVisible();
});

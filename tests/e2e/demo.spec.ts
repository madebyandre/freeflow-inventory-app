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
  await page.getByRole("link", { name: "Try the demo" }).first().click();

  await expect(page).toHaveURL(/\/app\/?$/);
  await expect(page.getByRole("heading", { name: "Dashboard" })).toBeVisible();
  await expect(page.getByRole("list", { name: "Low Stock" }).getByRole("listitem").first()).toBeVisible();
  await expect(page.getByRole("list", { name: "Dead Stock" }).getByRole("listitem").first()).toBeVisible();
  // The two Products selling below cost rank last, so the short list says so instead of hiding them.
  const margin = page.getByRole("region", { name: "Margin" });
  await expect(margin.getByText("2 more Products sold below cost")).toBeVisible();
  await margin.getByRole("button", { name: /^Show all/ }).click();
  await expect(margin.getByText("Sold below cost")).toHaveCount(2);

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

test("the top sellers list starts at 10 and can show them all", async ({ page }) => {
  await page.goto("/app/demo");
  const margin = page.getByRole("region", { name: "Margin" });
  const topSellers = margin.getByRole("list", { name: "Top sellers by Margin" });
  await expect(topSellers).toBeVisible();

  await expect(topSellers.getByRole("listitem")).toHaveCount(10);
  await expect(topSellers.getByRole("listitem").first()).toContainText("1");
  const showAll = margin.getByRole("button", { name: /^Show all \d+ Products$/ });
  await expect(showAll).toHaveAttribute("aria-expanded", "false");

  await showAll.click();
  const shown = await topSellers.getByRole("listitem").count();
  expect(shown).toBeGreaterThan(10);
  await expect(margin.getByRole("button", { name: "Show the top 10" })).toHaveAttribute("aria-expanded", "true");

  await margin.getByRole("button", { name: "Show the top 10" }).click();
  await expect(topSellers.getByRole("listitem")).toHaveCount(10);

  // Another period starts short again.
  await showAll.click();
  await margin.getByRole("link", { name: "90 days" }).click();
  await expect(margin.getByText("Margin over the last 90 days")).toBeVisible();
  await expect(topSellers.getByRole("listitem")).toHaveCount(10);
});

test("reaching a demo limit says why, where the visitor was working", async ({ page }) => {
  await page.goto("/app/demo");
  await expect(page.getByRole("heading", { name: "Dashboard" })).toBeVisible();
  for (let i = 0; i < 3; i++) {
    const created = await page.request.post("/api/users", {
      data: { name: "Sam", email: `sam-${randomUUID().slice(0, 8)}@freeflow.test`, temporaryPassword: "temporary password" },
    });
    expect(created.status()).toBe(201);
  }

  await page.getByRole("link", { name: "Users" }).click();
  await page.getByLabel("Name").fill("Fourth Helper");
  await page.getByLabel("Email").fill(`fourth-${randomUUID().slice(0, 8)}@freeflow.test`);
  await page.getByLabel("Temporary password").fill("temporary password");
  await page.getByRole("button", { name: "Add Staff" }).click();

  await expect(page.getByText("A demo holds up to 4 Users. Sign up to have no limit.")).toBeVisible();
});

import { randomUUID } from "node:crypto";
import { expect, type Page, type Route, test } from "@playwright/test";
import { signUp } from "./support.js";

/** Holds every request matching `pattern` until `release()`, so a loading state stays on screen. */
async function holdRequests(page: Page, pattern: string) {
  let release!: () => void;
  const released = new Promise<void>((resolve) => (release = resolve));
  const held: Route[] = [];
  await page.route(pattern, async (route) => {
    held.push(route);
    await released;
    await route.continue();
  });
  return { release, count: () => held.length };
}

test("logging in keeps the button busy until the dashboard has loaded", async ({ page }) => {
  const id = randomUUID().slice(0, 8);
  const email = `grace-${id}@freeflow.test`;
  await signUp(page, email, `Corner Coffee ${id}`);
  await page.getByRole("button", { name: "Log out" }).click();
  await expect(page.getByRole("heading", { name: "Log in" })).toBeVisible();

  const dashboard = await holdRequests(page, "**/api/dashboard");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password", { exact: true }).fill("correct horse battery");
  const loggedIn = page.waitForResponse((r) => r.url().endsWith("/api/session") && r.request().method() === "POST");
  await page.getByRole("button", { name: "Log in" }).click();
  await loggedIn;

  // The password was accepted, but the dashboard hasn't arrived: still working, and it says so.
  await expect.poll(dashboard.count).toBeGreaterThan(0);
  await page.waitForTimeout(400);
  const busy = page.getByRole("button", { name: "Logging in…" });
  await expect(busy).toBeVisible();
  await expect(busy).toBeDisabled();
  await expect(page.getByRole("progressbar", { name: "Loading page" })).toBeVisible();

  dashboard.release();
  await expect(page.getByRole("heading", { name: "Dashboard" })).toBeVisible();
  await expect(page.getByRole("progressbar", { name: "Loading page" })).toHaveCount(0);
});

test("moving to another page shows a progress bar until it has loaded", async ({ page }) => {
  const id = randomUUID().slice(0, 8);
  await signUp(page, `ada-${id}@freeflow.test`, `Kitchen Shop ${id}`);
  await expect(page.getByRole("heading", { name: "Dashboard" })).toBeVisible();
  await expect(page.getByRole("progressbar", { name: "Loading page" })).toHaveCount(0);

  const products = await holdRequests(page, "**/api/products?**");
  await page.getByRole("link", { name: "Products" }).click();
  await expect(page.getByRole("progressbar", { name: "Loading page" })).toBeVisible();

  products.release();
  await expect(page.getByRole("heading", { name: "Products" })).toBeVisible();
  await expect(page.getByRole("progressbar", { name: "Loading page" })).toHaveCount(0);
});

test("opening the app shows a loading screen while it checks who is signed in", async ({ page }) => {
  const id = randomUUID().slice(0, 8);
  await signUp(page, `kim-${id}@freeflow.test`, `Garden Shop ${id}`);

  const me = await holdRequests(page, "**/api/me");
  await page.goto("/app/");
  await expect(page.getByRole("status").filter({ hasText: "Loading Freeflow" })).toBeVisible();

  me.release();
  await expect(page.getByRole("heading", { name: "Dashboard" })).toBeVisible();
});

test("the log-in form is there at once, without waiting to see whether you're already signed in", async ({ page }) => {
  const me = await holdRequests(page, "**/api/me");
  await page.goto("/app/log-in");

  await expect(page.getByRole("heading", { name: "Log in" })).toBeVisible();
  await expect(page.getByLabel("Email")).toBeVisible();
  me.release();
});

test("someone who is already signed in is sent from the log-in page to the dashboard", async ({ page }) => {
  const id = randomUUID().slice(0, 8);
  await signUp(page, `lee-${id}@freeflow.test`, `Bike Shop ${id}`);

  await page.goto("/app/log-in");

  await expect(page.getByRole("heading", { name: "Dashboard" })).toBeVisible();
  await expect(page).toHaveURL(/\/app\/?$/);
});

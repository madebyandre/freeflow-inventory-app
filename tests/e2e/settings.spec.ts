import { randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";
import { signUp } from "./support.js";

test("an Admin changes the Dead Stock Window and the dashboard follows it", async ({ page }) => {
  const id = randomUUID().slice(0, 8);
  await signUp(page, `grace-${id}@freeflow.test`, `Corner Coffee ${id}`);

  const created = await page.request.post("/api/products", {
    data: { sku: "ESP-250", name: "Espresso beans 250g", category: "Coffee", costPrice: 450, salePrice: 899, reorderPoint: 0 },
  });
  expect(created.status()).toBe(201);
  const stocked = await page.request.post(`/api/products/${(await created.json()).id}/movements`, {
    data: { type: "in", quantity: 10, unitCost: 450 },
  });
  expect(stocked.status()).toBe(201);

  // Just arrived, so nothing is Dead Stock yet.
  await page.reload();
  const deadStock = page.getByRole("region", { name: "Dead Stock" });
  await expect(deadStock).toContainText("no Out in the last 30 days");
  await expect(deadStock).toContainText("No cash is stuck on the shelf.");

  await deadStock.getByRole("link", { name: "Change the window" }).click();
  await expect(page.getByRole("heading", { name: "Settings" })).toBeVisible();
  const window = page.getByLabel("Dead Stock Window (days)");
  await expect(window).toHaveValue("30");
  await expect(page.getByLabel("Currency")).toHaveValue("EUR");

  await window.fill("0");
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.getByText("Enter at least 1 day.")).toBeVisible();

  await window.fill("7");
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.getByText("Saved. Dead Stock now means no Out in the last 7 days.")).toBeVisible();

  await page.getByRole("link", { name: "Dashboard" }).click();
  await expect(deadStock).toContainText("no Out in the last 7 days");
});

test("a new Business starts in dollars, and an Admin can switch currency in Settings", async ({ page }) => {
  const id = randomUUID().slice(0, 8);
  await page.goto("/app/sign-up");
  await expect(page.getByLabel("Currency")).toHaveValue("USD");
  await page.getByLabel("Business name").fill(`Corner Coffee ${id}`);
  await page.getByLabel("Your name").fill("Grace Turner");
  await page.getByLabel("Email").fill(`grace-${id}@freeflow.test`);
  await page.getByLabel("Password", { exact: true }).fill("correct horse battery");
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page.getByRole("heading", { name: "Dashboard" })).toBeVisible();

  const created = await page.request.post("/api/products", {
    data: { sku: "ESP-250", name: "Espresso beans 250g", category: "Coffee", costPrice: 450, salePrice: 899, reorderPoint: 0 },
  });
  const stocked = await page.request.post(`/api/products/${(await created.json()).id}/movements`, {
    data: { type: "in", quantity: 10, unitCost: 450 },
  });
  expect(stocked.status()).toBe(201);
  await page.reload();
  await expect(page.getByRole("region", { name: "Stock Value" }).getByText("$45.00")).toBeVisible();

  await page.getByRole("link", { name: "Settings" }).click();
  const currency = page.getByLabel("Currency");
  await expect(currency).toHaveValue("USD");
  // A currency with another number of decimals would change every amount's size, so it isn't offered.
  await expect(currency.locator("option[value=JPY]")).toHaveCount(0);
  // Only currencies in use today are listed.
  await expect(currency.locator("option[value=EUR]")).toHaveCount(1);
  for (const retired of ["BGN", "HRK", "CUC", "SLL", "ZWL", "ANG", "XDR"]) {
    await expect(currency.locator(`option[value=${retired}]`)).toHaveCount(0);
  }
  await expect(page.getByText("Amounts keep their numbers and aren't converted.")).toBeVisible();

  await currency.selectOption("GBP");
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.getByText("Amounts are now in GBP.")).toBeVisible();

  await page.getByRole("link", { name: "Dashboard" }).click();
  await expect(page.getByRole("region", { name: "Stock Value" }).getByText("£45.00")).toBeVisible();
});

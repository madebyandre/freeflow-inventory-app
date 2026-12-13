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
  await expect(page.getByText("EUR. It's set at sign-up and can't be changed.")).toBeVisible();

  await window.fill("0");
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.getByText("Enter at least 1 day.")).toBeVisible();

  await window.fill("7");
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.getByText("Saved. Dead Stock now means no Out in the last 7 days.")).toBeVisible();

  await page.getByRole("link", { name: "Dashboard" }).click();
  await expect(deadStock).toContainText("no Out in the last 7 days");
});

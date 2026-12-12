import { randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";
import { signUp } from "./support.js";

test("the dashboard shows Stock Value and Low Stock, and follows new Stock Movements", async ({ page }) => {
  const id = randomUUID().slice(0, 8);
  await signUp(page, `grace-${id}@freeflow.test`, `Corner Coffee ${id}`);

  await expect(page.getByRole("heading", { name: "Dashboard" })).toBeVisible();
  await expect(page.getByText("Nothing to show yet")).toBeVisible();

  // Set up the catalogue through the API, with the browser's session.
  const productIds: string[] = [];
  for (const product of [
    { sku: "ESP-250", name: "Espresso beans 250g", costPrice: 450, reorderPoint: 12 },
    { sku: "FLT-100", name: "Paper filters", costPrice: 300, reorderPoint: 5 },
  ]) {
    const response = await page.request.post("/api/products", {
      data: { ...product, category: "Coffee", salePrice: 899 },
    });
    expect(response.status()).toBe(201);
    productIds.push((await response.json()).id);
  }

  await page.reload();
  await expect(page.getByText("€0.00")).toBeVisible();
  const lowStock = page.getByRole("list", { name: "Low Stock" });
  await expect(lowStock.getByRole("listitem")).toHaveCount(2);
  await expect(lowStock.getByRole("listitem").first()).toContainText("Espresso beans 250g");
  await expect(lowStock.getByRole("listitem").first()).toContainText("Out of Stock");
  await expect(lowStock.getByRole("listitem").first()).toContainText("12 short");

  // Receiving 20 bags at €5.00 lifts Espresso off the Low Stock list.
  await lowStock.getByRole("link", { name: /Espresso beans 250g/ }).click();
  await page.getByRole("link", { name: "Record stock" }).click();
  await page.getByLabel("Quantity").fill("20");
  await page.getByLabel("Unit Cost").fill("5.00");
  await page.getByRole("button", { name: "Record In" }).click();
  await expect(page.getByText("Now 20 on hand.")).toBeVisible();

  await page.getByRole("link", { name: "Dashboard" }).click();
  await expect(page.getByText("€100.00")).toBeVisible();
  await expect(lowStock.getByRole("listitem")).toHaveCount(1);
  await expect(lowStock).toContainText("Paper filters");
  await expect(lowStock).not.toContainText("Espresso beans 250g");

  // Once the filters are restocked too, nothing needs reordering.
  const restock = await page.request.post(`/api/products/${productIds[1]}/movements`, {
    data: { type: "in", quantity: 10, unitCost: 300 },
  });
  expect(restock.status()).toBe(201);
  await page.reload();
  await expect(page.getByText("€130.00")).toBeVisible();
  await expect(page.getByText("You're stocked up.", { exact: false })).toBeVisible();
  await expect(lowStock).toHaveCount(0);
});

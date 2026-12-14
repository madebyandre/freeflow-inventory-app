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
  const stockValue = page.getByRole("region", { name: "Stock Value" });
  await expect(stockValue.getByText("€0.00")).toBeVisible();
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
  await expect(stockValue.getByText("€100.00")).toBeVisible();
  await expect(lowStock.getByRole("listitem")).toHaveCount(1);
  await expect(lowStock).toContainText("Paper filters");
  await expect(lowStock).not.toContainText("Espresso beans 250g");

  // Once the filters are restocked too, nothing needs reordering.
  const restock = await page.request.post(`/api/products/${productIds[1]}/movements`, {
    data: { type: "in", quantity: 10, unitCost: 300 },
  });
  expect(restock.status()).toBe(201);
  await page.reload();
  await expect(stockValue.getByText("€130.00")).toBeVisible();
  await expect(page.getByText("You're stocked up.", { exact: false })).toBeVisible();
  await expect(lowStock).toHaveCount(0);
});

test("Margin ranks top sellers by what they earned, marks selling below cost and follows the period", async ({
  page,
}) => {
  const id = randomUUID().slice(0, 8);
  await signUp(page, `ada-${id}@freeflow.test`, `Kitchen Shop ${id}`);

  const ids: Record<string, string> = {};
  for (const product of [
    { sku: "GRINDER", name: "Burr grinder", costPrice: 5000, salePrice: 8000 },
    { sku: "KETTLE", name: "Gooseneck kettle", costPrice: 3000, salePrice: 3500 },
  ]) {
    const created = await page.request.post("/api/products", {
      data: { ...product, category: "Equipment", reorderPoint: 0 },
    });
    expect(created.status()).toBe(201);
    ids[product.sku] = (await created.json()).id;
    const stocked = await page.request.post(`/api/products/${ids[product.sku]}/movements`, {
      data: { type: "in", quantity: 5, unitCost: product.costPrice },
    });
    expect(stocked.status()).toBe(201);
  }
  const sold = await page.request.post(`/api/products/${ids.GRINDER}/movements`, {
    data: { type: "out", quantity: 1, unitSalePrice: 8000 },
  });
  expect(sold.status()).toBe(201);

  // Two kettles go at €25.00 each, €5.00 below what they cost.
  await page.goto(`/app/products/${ids.KETTLE}/record`);
  await page.locator("label[for=type-out]").click();
  await page.getByLabel("Quantity").fill("2");
  await page.getByLabel("Unit Sale Price").fill("25.00");
  await page.getByRole("button", { name: "Record Out" }).click();
  await expect(page.getByText("Now 3 on hand.")).toBeVisible();

  await page.getByRole("link", { name: "Dashboard" }).click();
  const margin = page.getByRole("region", { name: "Margin" });
  await expect(margin.getByText("Margin over the last 30 days")).toBeVisible();
  await expect(margin.getByText("€20.00", { exact: true })).toBeVisible();
  const topSellers = margin.getByRole("list", { name: "Top sellers by Margin" });
  await expect(topSellers.getByRole("listitem")).toHaveCount(2);
  await expect(topSellers.getByRole("listitem").first()).toContainText("Burr grinder");
  await expect(topSellers.getByRole("listitem").first()).toContainText("€30.00");
  await expect(topSellers.getByRole("listitem").last()).toContainText("Gooseneck kettle");
  await expect(topSellers.getByRole("listitem").last()).toContainText("-€10.00");
  await expect(topSellers.getByRole("listitem").last()).toContainText("Sold below cost");

  // Today's sales are in the last 7 days too.
  await margin.getByRole("link", { name: "7 days" }).click();
  await expect(page).toHaveURL(/\?days=7$/);
  await expect(margin.getByText("Margin over the last 7 days")).toBeVisible();
  await expect(margin.getByRole("link", { name: "7 days" })).toHaveAttribute("aria-current", "true");
  await expect(topSellers.getByRole("listitem")).toHaveCount(2);

  // A range from last year had no Outs.
  await margin.getByRole("button", { name: "Custom" }).click();
  await margin.getByLabel("From", { exact: true }).fill("2025-01-01");
  await margin.getByLabel("To", { exact: true }).fill("2025-01-31");
  await margin.getByRole("button", { name: "Show Margin" }).click();
  await expect(page).toHaveURL(/\?from=2025-01-01&to=2025-01-31$/);
  await expect(margin.getByText("Margin over Jan 1, 2025 – Jan 31, 2025")).toBeVisible();
  await expect(margin.getByText("No Outs in Jan 1, 2025 – Jan 31, 2025", { exact: false })).toBeVisible();
  await expect(topSellers).toHaveCount(0);
});

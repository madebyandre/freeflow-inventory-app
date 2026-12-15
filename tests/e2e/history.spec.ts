import { randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import { expect, test } from "@playwright/test";
import { signUp } from "./support.js";

test("the Movement history can be filtered and exported to a CSV that matches", async ({ page }) => {
  const id = randomUUID().slice(0, 8);
  await signUp(page, `grace-${id}@freeflow.test`, `Corner Coffee ${id}`);

  const productIds: string[] = [];
  for (const product of [
    { sku: "ESP-250", name: "Espresso beans 250g", costPrice: 450, salePrice: 899 },
    { sku: "FLT-100", name: "Paper filters", costPrice: 300, salePrice: 500 },
  ]) {
    const response = await page.request.post("/api/products", {
      data: { ...product, category: "Coffee", reorderPoint: 0 },
    });
    expect(response.status()).toBe(201);
    productIds.push((await response.json()).id);
  }
  const record = async (productId: string, data: object) =>
    expect((await page.request.post(`/api/products/${productId}/movements`, { data })).status()).toBe(201);
  await record(productIds[0]!, { type: "in", quantity: 20, unitCost: 450 });
  await record(productIds[1]!, { type: "in", quantity: 10, unitCost: 300 });
  await record(productIds[0]!, { type: "out", quantity: 3, unitSalePrice: 899 });
  await record(productIds[0]!, { type: "adjustment", direction: "remove", quantity: 1, reason: "damaged", note: "Dropped" });

  await page.getByRole("link", { name: "History", exact: true }).click();
  const list = page.getByRole("list", { name: "Stock Movements" });
  await expect(list.getByRole("listitem")).toHaveCount(4);
  await expect(list.getByRole("listitem").first()).toContainText("Adjustment");
  await expect(list.getByRole("listitem").first()).toContainText("Damaged");

  // Filter to the Espresso's Outs.
  await page.getByLabel("Product").selectOption({ label: "Espresso beans 250g (ESP-250)" });
  await page.getByLabel("Type").selectOption("out");
  await page.getByRole("button", { name: "Apply filters" }).click();
  await expect(list.getByRole("listitem")).toHaveCount(1);
  await expect(list).toContainText("Out −3 at €8.99");
  await expect(page).toHaveURL(/type=out/);

  // The export holds exactly the rows the filters show.
  const download = page.waitForEvent("download");
  await page.getByRole("link", { name: "Export to CSV" }).click();
  const file = await (await download).path();
  const lines = (await readFile(file, "utf8")).replace(/^﻿/, "").trim().split("\r\n");
  expect(lines).toHaveLength(2);
  expect(lines[0]).toBe(
    "Date (UTC),SKU,Product,Type,Quantity change,Unit cost,Unit sale price,Cost price at sale,Adjustment reason,Note,User",
  );
  expect(lines[1]).toMatch(/^\d{4}-\d{2}-\d{2}T[\d:.]+Z,ESP-250,Espresso beans 250g,Out,-3,,8\.99,4\.50,,,Grace Turner$/);

  // Clearing the filters brings every Movement back, and nothing matching shows a message.
  await page.getByRole("link", { name: "Clear filters" }).click();
  await expect(list.getByRole("listitem")).toHaveCount(4);
  await page.getByLabel("Type").selectOption("in");
  await page.getByLabel("Adjustment Reason").selectOption("damaged");
  await page.getByRole("button", { name: "Apply filters" }).click();
  await expect(page.getByText("No Movements match")).toBeVisible();
});

test("the history loads further pages on request", async ({ page }) => {
  const id = randomUUID().slice(0, 8);
  await signUp(page, `ada-${id}@freeflow.test`, `Kitchen Shop ${id}`);
  const created = await page.request.post("/api/products", {
    data: { sku: "BULK", name: "Bulk item", category: "Bulk", costPrice: 100, salePrice: 200, reorderPoint: 0 },
  });
  const productId = (await created.json()).id;
  for (let i = 0; i < 55; i++) {
    const response = await page.request.post(`/api/products/${productId}/movements`, {
      data: { type: "in", quantity: 1, unitCost: 100 },
    });
    expect(response.status()).toBe(201);
  }

  await page.getByRole("link", { name: "History", exact: true }).click();
  const rows = page.getByRole("list", { name: "Stock Movements" }).getByRole("listitem");
  await expect(rows).toHaveCount(50);
  await page.getByRole("button", { name: "Load more" }).click();
  await expect(rows).toHaveCount(55);
  await expect(page.getByRole("button", { name: "Load more" })).toHaveCount(0);
});

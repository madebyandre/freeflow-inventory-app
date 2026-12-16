import { randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import { expect, type Page, test } from "@playwright/test";
import { signUp } from "./support.js";

const header = "sku,name,category,cost_price,sale_price,reorder_point,opening_quantity";

async function chooseFile(page: Page, ...lines: string[]) {
  await page.getByLabel("CSV file").setInputFiles({
    name: "products.csv",
    mimeType: "text/csv",
    buffer: Buffer.from([header, ...lines].join("\r\n")),
  });
  await page.getByRole("button", { name: "Preview" }).click();
}

test("a new Business imports its catalogue, records stock and sees it on the dashboard", async ({ page }) => {
  const id = randomUUID().slice(0, 8);
  await signUp(page, `grace-${id}@freeflow.test`, `Corner Coffee ${id}`);

  await page.getByRole("link", { name: "import them from a CSV" }).click();
  const download = page.waitForEvent("download");
  await page.getByRole("link", { name: "Download the template" }).click();
  const template = await readFile(await (await download).path(), "utf8");
  expect(template.replace(/^﻿/, "")).toBe(`${header}\r\n`);

  // A bad row is explained, and nothing can be saved.
  await chooseFile(page, "ESP-250,Espresso beans 250g,Coffee,4.50,8.99,12,20", "FLT-100,,Coffee,3,5,5,4");
  const rows = page.getByRole("list", { name: "Rows" }).locator("> li");
  await expect(rows).toHaveCount(2);
  await expect(rows.nth(1)).toContainText("name: Enter a name.");
  await expect(page.getByRole("button", { name: /^Import/ })).toHaveCount(0);

  await chooseFile(page, "ESP-250,Espresso beans 250g,Coffee,4.50,8.99,12,20", "FLT-100,Paper filters,Coffee,3,5,5,4");
  await expect(page.getByText("2 new, 0 updated")).toBeVisible();
  await page.getByRole("button", { name: "Import 2 Products" }).click();
  await expect(page.getByText("Imported: 2 new, 0 updated, 2 with opening stock.")).toBeVisible();

  await page.getByRole("link", { name: "Products", exact: true }).click();
  await page.getByRole("link", { name: /Espresso beans 250g/ }).click();
  await page.getByRole("link", { name: "Record stock" }).click();
  // With stock on hand the form starts on Out, so choose In.
  await page.locator('label[for="type-in"]').click();
  await page.getByLabel("Quantity").fill("10");
  await page.getByLabel(/Unit Cost/).fill("5.00");
  await page.getByRole("button", { name: /^Record/ }).click();
  await expect(page.getByText("30 on hand").first()).toBeVisible();

  // The form stays open for the next Movement.
  await page.locator('label[for="type-out"]').click();
  await page.getByLabel("Quantity").fill("27");
  await page.getByLabel(/Unit Sale Price/).fill("9.00");
  await page.getByRole("button", { name: /^Record/ }).click();
  await expect(page.getByText("3 on hand").first()).toBeVisible();

  // Stock Value: 3 × €5.00 + 4 × €3.00. Margin: 27 × (€9.00 − €5.00).
  await page.getByRole("link", { name: "Dashboard", exact: true }).click();
  await expect(page.getByRole("region", { name: "Stock Value" })).toContainText("€27.00");
  const lowStock = page.getByRole("list", { name: "Low Stock" });
  await expect(lowStock.getByRole("listitem")).toHaveCount(2);
  await expect(lowStock).toContainText("Espresso beans 250g");
  await expect(page.getByText("€108.00").first()).toBeVisible();
});

test("an Admin can reach the import from the Products page, and an oversized file is refused", async ({ page }) => {
  const id = randomUUID().slice(0, 8);
  await signUp(page, `ada-${id}@freeflow.test`, `Kitchen Shop ${id}`);
  const created = await page.request.post("/api/products", {
    data: { sku: "BULK", name: "Bulk item", category: "Bulk", costPrice: 100, salePrice: 200, reorderPoint: 0 },
  });
  expect(created.status()).toBe(201);

  await page.getByRole("link", { name: "Products", exact: true }).click();
  await page.getByRole("link", { name: "Import CSV" }).click();
  await chooseFile(page, " ".repeat(4_500_000));

  await expect(page.getByRole("alert")).toContainText("larger than 4.5 MB");
});

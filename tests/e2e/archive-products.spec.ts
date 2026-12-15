import { randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";
import { signUp } from "./support.js";

test("archiving is refused while there's stock, then allowed after a removing Adjustment, and can be undone", async ({
  page,
}) => {
  const id = randomUUID().slice(0, 8);
  await signUp(page, `grace-${id}@freeflow.test`, `Corner Coffee ${id}`);
  const created = await page.request.post("/api/products", {
    data: {
      sku: "ESP-250",
      name: "Espresso beans 250g",
      category: "Coffee",
      costPrice: 450,
      salePrice: 899,
      reorderPoint: 0,
    },
  });
  expect(created.status()).toBe(201);
  const productId = (await created.json()).id;

  await page.goto(`/app/products/${productId}/record`);
  await page.getByLabel("Quantity").fill("4");
  await page.getByLabel("Unit Cost").fill("4.50");
  await page.getByRole("button", { name: "Record In" }).click();
  await expect(page.getByText("Now 4 on hand.")).toBeVisible();

  // With stock on hand, archiving is refused and says what to do.
  await page.goto(`/app/products/${productId}`);
  await page.getByRole("button", { name: "Archive Product" }).click();
  await expect(page.getByRole("alert")).toContainText("Record an Adjustment or sell the stock first");
  await expect(page.getByRole("heading", { name: "Espresso beans 250g" })).toBeVisible();

  // Removing the stock with an Adjustment lets it through.
  await page.getByRole("link", { name: "Record stock" }).click();
  await page.getByText("Adjustment", { exact: true }).click();
  await page.getByLabel("Direction").selectOption("remove");
  await page.getByLabel("Adjustment Reason").selectOption("damaged");
  await page.getByLabel("Quantity").fill("4");
  await page.getByRole("button", { name: "Record Adjustment" }).click();
  await expect(page.getByText("Now 0 on hand.")).toBeVisible();

  await page.goto(`/app/products/${productId}`);
  await page.getByRole("button", { name: "Archive Product" }).click();
  await expect(page.getByRole("heading", { name: "Archived Products" })).toBeVisible();
  await expect(page.getByRole("link", { name: /Espresso beans 250g/ })).toBeVisible();

  // It's gone from the Product list and from choosing a Product to record against.
  await page.getByRole("link", { name: "Products", exact: true }).click();
  await expect(page.getByText("No Products", { exact: false }).first()).toBeVisible();
  await expect(page.getByRole("link", { name: /Espresso beans 250g/ })).toHaveCount(0);

  // Its history stays, it takes no new stock, and an Admin can un-archive it.
  await page.goto(`/app/products/${productId}`);
  await expect(page.getByText("This Product is archived")).toBeVisible();
  await expect(page.getByRole("list", { name: "Stock Movements" }).getByRole("listitem")).toHaveCount(2);
  await expect(page.getByRole("link", { name: "Record stock" })).toHaveCount(0);
  await page.getByRole("button", { name: "Un-archive Product" }).click();
  await expect(page.getByRole("button", { name: "Archive Product" })).toBeVisible();
  await page.getByRole("link", { name: "Products", exact: true }).click();
  await expect(page.getByRole("link", { name: /Espresso beans 250g/ })).toBeVisible();
});

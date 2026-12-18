import { randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";
import { signUp } from "./support.js";

test("an Admin adds, finds and edits a Product; Staff can only view it", async ({ page }) => {
  const id = randomUUID().slice(0, 8);
  await signUp(page, `grace-${id}@freeflow.test`, `Corner Coffee ${id}`);

  await page.getByRole("link", { name: "Products", exact: true }).click();
  await expect(page.getByText("No Products yet")).toBeVisible();
  await page.getByRole("link", { name: "Add a Product" }).click();

  await page.getByLabel("SKU").fill("ESP-250");
  await page.getByLabel("Name").fill("Espresso beans 250g");
  await page.getByLabel("Category").fill("Coffee");
  await page.getByLabel("Cost Price").fill("4.50");
  await page.getByLabel("Sale Price").fill("8.99");
  await page.getByLabel("Reorder Point").fill("12");
  await page.getByRole("button", { name: "Save Product" }).click();

  await expect(page.getByRole("heading", { name: "Espresso beans 250g" })).toBeVisible();
  await expect(page.getByText("€8.99")).toBeVisible();
  await expect(page.getByText("€4.50")).toBeVisible();

  await page.getByRole("link", { name: "Edit" }).click();
  await page.getByLabel("SKU").fill("ESP-250-DARK");
  await page.getByRole("button", { name: "Save Product" }).click();
  await expect(page.getByText("ESP-250-DARK")).toBeVisible();

  await page.getByRole("link", { name: "Products", exact: true }).click();
  await page.getByRole("searchbox", { name: "Search" }).fill("dark");
  await page.getByRole("button", { name: "Search" }).click();
  await expect(page.getByRole("link", { name: /Espresso beans 250g/ })).toBeVisible();
  await page.getByRole("searchbox", { name: "Search" }).fill("tea");
  await page.getByRole("button", { name: "Search" }).click();
  await expect(page.getByText("No Products match")).toBeVisible();

  // Staff see the catalogue but no way to change it.
  await page.getByRole("link", { name: "Users" }).click();
  await page.getByLabel("Name").fill("Sam Walker");
  await page.getByLabel("Email").fill(`sam-${id}@freeflow.test`);
  await page.getByLabel("Temporary password").fill("temporary password");
  await page.getByRole("button", { name: "Add Staff" }).click();
  await expect(page.getByText("Sam Walker")).toBeVisible();
  await page.getByRole("button", { name: "Log out" }).click();
  await expect(page.getByRole("heading", { name: "Log in" })).toBeVisible();
  await page.getByLabel("Email").fill(`sam-${id}@freeflow.test`);
  await page.getByLabel("Password", { exact: true }).fill("temporary password");
  await page.getByRole("button", { name: "Log in" }).click();
  await page.getByLabel("Current password", { exact: true }).fill("temporary password");
  await page.getByLabel("New password", { exact: true }).fill("sam own password");
  await page.getByRole("button", { name: "Save new password" }).click();

  await page.getByRole("link", { name: "Products", exact: true }).click();
  await page.getByRole("link", { name: /Espresso beans 250g/ }).click();
  await expect(page.getByRole("heading", { name: "Espresso beans 250g" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Edit" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Archive Product" })).toHaveCount(0);
  await page.goto("/app/products/new");
  await expect(page.getByRole("heading", { name: "Dashboard" })).toBeVisible();
});

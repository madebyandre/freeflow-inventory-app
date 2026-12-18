import { randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";

test("a business owner signs up, logs out and logs back in", async ({ page }) => {
  const id = randomUUID().slice(0, 8);
  const email = `owner-${id}@freeflow.test`;
  const businessName = `Corner Coffee ${id}`;

  await page.goto("/");
  await page.getByRole("navigation", { name: "Account" }).getByRole("link", { name: "Sign up" }).click();

  await page.getByLabel("Business name").fill(businessName);
  await page.getByLabel("Currency").selectOption("EUR");
  await page.getByLabel("Your name").fill("Grace Turner");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password", { exact: true }).fill("correct horse battery");
  await page.getByRole("button", { name: "Create account" }).click();

  await expect(page).toHaveURL(/\/app\/?$/);
  await expect(page.getByText(businessName)).toBeVisible();

  await page.reload();
  await expect(page.getByText(businessName)).toBeVisible();

  await page.getByRole("button", { name: "Log out" }).click();
  await expect(page).toHaveURL(/\/app\/log-in$/);

  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password", { exact: true }).fill("correct horse battery");
  await page.getByRole("button", { name: "Log in" }).click();

  await expect(page.getByText(businessName)).toBeVisible();
});

test("signed-out visitors to the app are sent to log in", async ({ page }) => {
  await page.goto("/app");

  await expect(page).toHaveURL(/\/app\/log-in$/);
  await expect(page.getByRole("heading", { name: "Log in" })).toBeVisible();
});

test("wrong credentials show a clear message", async ({ page }) => {
  await page.goto("/app/log-in");

  await page.getByLabel("Email").fill(`nobody-${Date.now()}-${Math.random().toString(36).slice(2, 8)}@freeflow.test`);
  await page.getByLabel("Password", { exact: true }).fill("wrong password");
  await page.getByRole("button", { name: "Log in" }).click();

  const alert = page.getByRole("alert");
  await expect(alert).toContainText("don't match an account");
  await expect(alert).toBeFocused();
});

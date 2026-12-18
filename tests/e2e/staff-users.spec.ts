import { randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";
import { signUp } from "./support.js";

test("an Admin adds Staff, who must change their password and can't reach Admin pages", async ({ page }) => {
  const id = randomUUID().slice(0, 8);
  const staffEmail = `sam-${id}@freeflow.test`;
  await signUp(page, `grace-${id}@freeflow.test`, `Corner Coffee ${id}`);

  await page.getByRole("link", { name: "Users" }).click();
  await expect(page.getByRole("heading", { name: "Users" })).toBeVisible();
  await page.getByLabel("Name").fill("Sam Walker");
  await page.getByLabel("Email").fill(staffEmail);
  await page.getByLabel("Temporary password").fill("temporary password");
  await page.getByRole("button", { name: "Add Staff" }).click();
  const row = page.getByRole("listitem").filter({ hasText: "Sam Walker" });
  await expect(row).toContainText("Staff");
  await expect(row).toContainText("Must change password");

  await page.getByRole("button", { name: "Log out" }).click();
  await expect(page.getByRole("heading", { name: "Log in" })).toBeVisible();
  await page.getByLabel("Email").fill(staffEmail);
  await page.getByLabel("Password", { exact: true }).fill("temporary password");
  await page.getByRole("button", { name: "Log in" }).click();

  await expect(page).toHaveURL(/\/app\/change-password$/);
  await page.getByLabel("Current password", { exact: true }).fill("temporary password");
  await page.getByLabel("New password", { exact: true }).fill("sam own password");
  await page.getByRole("button", { name: "Save new password" }).click();

  await expect(page.getByRole("heading", { name: "Dashboard" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Users" })).toHaveCount(0);
  await expect(page.getByRole("link", { name: "Settings" })).toHaveCount(0);

  await page.goto("/app/users");
  await expect(page.getByRole("heading", { name: "Dashboard" })).toBeVisible();
  await page.goto("/app/settings");
  await expect(page.getByRole("heading", { name: "Dashboard" })).toBeVisible();
});

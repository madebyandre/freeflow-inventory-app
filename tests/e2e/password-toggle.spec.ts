import { randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";
import { signUp } from "./support.js";

test("the log-in password can be shown and hidden again", async ({ page }) => {
  await page.goto("/app/log-in");
  const password = page.getByLabel("Password", { exact: true });
  await password.fill("correct horse battery");
  await expect(password).toHaveAttribute("type", "password");

  const show = page.getByRole("button", { name: "Show password" });
  await expect(show).toHaveAttribute("aria-pressed", "false");
  await show.click();

  await expect(password).toHaveAttribute("type", "text");
  await expect(password).toHaveValue("correct horse battery");
  const hide = page.getByRole("button", { name: "Hide password" });
  await expect(hide).toHaveAttribute("aria-pressed", "true");

  await hide.click();
  await expect(password).toHaveAttribute("type", "password");
  await expect(password).toHaveValue("correct horse battery");
});

test("the toggle is reachable with the keyboard and keeps focus where you were", async ({ page }) => {
  await page.goto("/app/log-in");
  const password = page.getByLabel("Password", { exact: true });
  await password.fill("correct horse battery");

  await page.keyboard.press("Tab");
  await expect(page.getByRole("button", { name: "Show password" })).toBeFocused();
  await page.keyboard.press("Enter");

  await expect(password).toHaveAttribute("type", "text");
  await expect(page.getByRole("button", { name: "Hide password" })).toBeFocused();
});

test("sign-up has the toggle, and a shown password is still sent as typed", async ({ page }) => {
  const id = randomUUID().slice(0, 8);
  await page.goto("/app/sign-up");
  await page.getByLabel("Business name").fill(`Corner Coffee ${id}`);
  await page.getByLabel("Your name").fill("Grace Turner");
  await page.getByLabel("Email").fill(`grace-${id}@freeflow.test`);
  await page.getByLabel("Password", { exact: true }).fill("correct horse battery");
  await page.getByRole("button", { name: "Show password" }).click();
  await expect(page.getByLabel("Password", { exact: true })).toHaveAttribute("type", "text");

  await page.getByRole("button", { name: "Create account" }).click();

  await expect(page.getByRole("heading", { name: "Dashboard" })).toBeVisible();
});

test("the change-password page toggles each password on its own", async ({ page }) => {
  const id = randomUUID().slice(0, 8);
  await signUp(page, `ada-${id}@freeflow.test`, `Kitchen Shop ${id}`);
  await page.goto("/app/change-password");
  const current = page.getByLabel("Current password", { exact: true });
  const next = page.getByLabel("New password", { exact: true });
  await current.fill("correct horse battery");
  await next.fill("a brand new password");

  await page.getByRole("button", { name: "Show new password" }).click();

  await expect(next).toHaveAttribute("type", "text");
  await expect(current).toHaveAttribute("type", "password");
  await page.getByRole("button", { name: "Show current password" }).click();
  await expect(current).toHaveAttribute("type", "text");
  await page.getByRole("button", { name: "Hide new password" }).click();
  await expect(next).toHaveAttribute("type", "password");
  await expect(current).toHaveAttribute("type", "text");
});

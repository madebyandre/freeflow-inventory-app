import { expect, type Page } from "@playwright/test";

/** Signs up a new Business in the browser and waits for the app to open. */
export async function signUp(page: Page, email: string, businessName: string) {
  await page.goto("/app/sign-up");
  await page.getByLabel("Business name").fill(businessName);
  await page.getByLabel("Currency").selectOption("EUR");
  await page.getByLabel("Your name").fill("Grace Turner");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password", { exact: true }).fill("correct horse battery");
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page.getByText(businessName)).toBeVisible();
}

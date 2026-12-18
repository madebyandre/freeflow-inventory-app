import { expect, test } from "@playwright/test";

test("the landing page leads into the app", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1, name: /cash is sitting on your shelves/ })).toBeVisible();

  await page.getByRole("link", { name: "Log in" }).click();

  await expect(page).toHaveURL(/\/app\/log-in$/);
  await expect(page.getByRole("link", { name: "Freeflow" })).toBeVisible();
});

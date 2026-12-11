import { expect, test, type Page } from "@playwright/test";

const DEMO_PASSWORD = "Demo!2026";

async function login(page: Page, email: string) {
  await page.goto("/login");
  await page.getByLabel("Adresse e-mail").fill(email);
  await page.getByLabel("Mot de passe").fill(DEMO_PASSWORD);
  await page.getByRole("button", { name: "Se connecter" }).click();
  await page.waitForURL(/\/dashboard/);
}

test.describe("notifications", () => {
  test("la boîte de notifications est accessible depuis la barre supérieure", async ({ page }) => {
    await login(page, "admin@demo.local");
    await page.getByRole("link", { name: /Notifications/ }).click();
    await page.waitForURL(/\/notifications/);

    await expect(page.getByRole("heading", { name: "Notifications" })).toBeVisible();
    await expect(page.getByText("Boîte de réception")).toBeVisible();
    await expect(
      page.getByText(/Aucune notification|Revue technique|Revue QSE|Publication/).first(),
    ).toBeVisible();
  });
});

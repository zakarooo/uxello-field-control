import { expect, test, type Page } from "@playwright/test";

const DEMO_PASSWORD = "Demo!2026";

async function login(page: Page, email: string) {
  await page.goto("/login");
  await page.getByLabel("Adresse e-mail").fill(email);
  await page.getByLabel("Mot de passe").fill(DEMO_PASSWORD);
  await page.getByRole("button", { name: "Se connecter" }).click();
  await page.waitForURL(/\/dashboard/);
}

test.describe("qualité et sécurité", () => {
  test("l'administrateur consulte une anomalie critique, les autorisations et les points d'arrêt", async ({
    page,
  }) => {
    await login(page, "admin@demo.local");

    await page.goto("/anomalies/00000000-0000-4000-8000-000000000800");
    await expect(page.getByRole("heading", { name: /Défaut de supervision persistant/ })).toBeVisible();
    await expect(page.getByText("Anomalie critique").first()).toBeVisible();
    await expect(page.getByText("Preuve de résolution").first()).toBeVisible();

    await page.goto("/authorizations");
    await expect(page.getByRole("heading", { name: "Autorisations et points d'arrêt" })).toBeVisible();
    await expect(page.getByText("Neutralisation").first()).toBeVisible();

    await page.goto("/work-orders/00000000-0000-4000-8000-000000000104");
    await expect(page.getByRole("heading", { name: "Autorisations" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Points d'arrêt" })).toBeVisible();
  });

  test("le technicien n'accède pas au registre des autorisations", async ({ page }) => {
    await login(page, "technicien@demo.local");
    await page.goto("/authorizations");
    await expect(page).toHaveURL(/\/forbidden/);
  });
});

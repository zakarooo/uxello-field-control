import { expect, test, type Page } from "@playwright/test";

const DEMO_PASSWORD = "Demo!2026";
const QFUEL_REFERENCE = "PROC-SPR-QFUEL-001";

async function login(page: Page, email: string) {
  await page.goto("/login");
  await page.getByLabel("Adresse e-mail").fill(email);
  await page.getByLabel("Mot de passe").fill(DEMO_PASSWORD);
  await page.getByRole("button", { name: "Se connecter" }).click();
  await page.waitForURL(/\/dashboard/);
}

async function logout(page: Page) {
  await page.getByRole("button", { name: "Se déconnecter" }).click();
  await page.waitForURL(/\/login/);
}

async function openQFuelVersion(page: Page) {
  await page.goto("/procedures");
  await page.getByRole("link", { name: QFUEL_REFERENCE }).click();
  await page.waitForURL(/\/procedures\/[0-9a-f-]+$/);
  await page.getByRole("link", { name: "v1" }).click();
  await page.waitForURL(/\/versions\/[0-9a-f-]+$/);
}

test.describe("recette métier — mode opératoire complet", () => {
  test("rédaction, revue technique, revue QSE et publication", async ({ page }) => {
    await login(page, "qse@demo.local");
    await openQFuelVersion(page);

    await page.getByText("Ajouter une étape").click();
    const stepForm = page
      .locator("form")
      .filter({ has: page.getByPlaceholder("Titre de l'étape *") });
    await stepForm.getByPlaceholder("Titre de l'étape *").fill("Contrôle de démonstration");
    await stepForm
      .locator('select[name="phaseId"]')
      .selectOption({ label: "Exécution — Exécution de la maintenance" });
    await page.getByRole("button", { name: "Ajouter l'étape" }).click();
    await page.waitForLoadState("networkidle");
    await expect(page.getByText("Contrôle de démonstration").first()).toBeVisible();

    await page.getByRole("button", { name: "Soumettre à la revue technique" }).click();
    await page.waitForLoadState("networkidle");
    await expect(page.getByText("En revue technique").first()).toBeVisible();

    await logout(page);
    await login(page, "affaires@demo.local");
    await openQFuelVersion(page);
    await page.getByRole("button", { name: "Approuver la revue technique" }).click();
    await page.waitForLoadState("networkidle");
    await expect(page.getByText("En revue QSE").first()).toBeVisible();

    await logout(page);
    await login(page, "admin@demo.local");
    await openQFuelVersion(page);
    await page.getByRole("button", { name: "Approuver la revue QSE" }).click();
    await page.waitForLoadState("networkidle");
    await expect(page.getByText("Validée").first()).toBeVisible();

    await logout(page);
    await login(page, "directeur@demo.local");
    await openQFuelVersion(page);
    await page.getByRole("button", { name: "Publier la version" }).click();
    await page.waitForLoadState("networkidle");
    await expect(page.getByText("Publiée").first()).toBeVisible();
  });
});

import { expect, test, type Page } from "@playwright/test";

const DEMO_PASSWORD = "Demo!2026";

async function login(page: Page, email: string) {
  await page.goto("/login");
  await page.getByLabel("Adresse e-mail").fill(email);
  await page.getByLabel("Mot de passe").fill(DEMO_PASSWORD);
  await page.getByRole("button", { name: "Se connecter" }).click();
  await page.waitForURL(/\/dashboard/);
}

test.describe("modes opératoires", () => {
  test("un brouillon Q-Fuel affiche son cadrage, ses phases et ses risques", async ({ page }) => {
    await login(page, "admin@demo.local");

    await page.goto("/procedures");
    await page.getByRole("link", { name: "PROC-SPR-QFUEL-001" }).click();
    await page.waitForURL(/\/procedures\/[0-9a-f-]+$/);
    await expect(
      page.getByRole("heading", { name: /Maintenance d'un système d'arrosage Q-Fuel/ }),
    ).toBeVisible();

    await page.getByRole("link", { name: "v1" }).click();
    await page.waitForURL(/\/versions\/[0-9a-f-]+$/);

    await expect(page.getByText("Brouillon").first()).toBeVisible();
    await expect(page.getByRole("heading", { name: "Cadrage du mode opératoire" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Phases", exact: true })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Analyse des risques" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Mise en sécurité" })).toBeVisible();
    await expect(page.getByText("Séquences automatiques d'arrosage").first()).toBeVisible();
    await expect(page.getByText("Consignation").first()).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Soumettre à la revue technique" }),
    ).toBeVisible();
  });

  test("le technicien consulte le brouillon sans pouvoir le modifier", async ({ page }) => {
    await login(page, "technicien@demo.local");

    await page.goto("/procedures");
    await page.getByRole("link", { name: "PROC-SPR-QFUEL-001" }).click();
    await page.waitForURL(/\/procedures\/[0-9a-f-]+$/);
    await page.getByRole("link", { name: "v1" }).click();
    await page.waitForURL(/\/versions\/[0-9a-f-]+$/);

    await expect(page.getByRole("heading", { name: "Cadrage et périmètre" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Soumettre en revue" })).toHaveCount(0);
    await expect(
      page.getByRole("button", { name: "Soumettre à la revue technique" }),
    ).toHaveCount(0);
    await expect(page.getByText("Aucune action disponible")).toBeVisible();
    await expect(page.getByText("Modifier l'étape")).toHaveCount(0);
  });
});

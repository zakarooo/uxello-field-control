import { expect, test, type Page } from "@playwright/test";

const DEMO_PASSWORD = "Demo!2026";

async function login(page: Page, email: string) {
  await page.goto("/login");
  await page.getByLabel("Adresse e-mail").fill(email);
  await page.getByLabel("Mot de passe").fill(DEMO_PASSWORD);
  await page.getByRole("button", { name: "Se connecter" }).click();
  await page.waitForURL(/\/dashboard/);
}

async function expectForbidden(page: Page, path: string) {
  await page.goto(path);
  await expect(page).toHaveURL(/\/forbidden/);
  await expect(page.getByRole("heading", { name: "Accès non autorisé" })).toBeVisible();
}

test.describe("contrôle d'accès aux modules", () => {
  test("le responsable client ne peut pas ouvrir les modules sans permission", async ({ page }) => {
    await login(page, "client@demo.local");

    await expectForbidden(page, "/stats");
    await expectForbidden(page, "/procedures");
    await expectForbidden(page, "/procedures/00000000-0000-4000-8000-000000000082");
    await expectForbidden(page, "/anomalies");
    await expectForbidden(page, "/anomalies/00000000-0000-4000-8000-000000000801");
    await expectForbidden(page, "/equipment");
    await expectForbidden(page, "/equipment/00000000-0000-4000-8000-000000000060");
  });

  test("le responsable client conserve l'accès à ses clients et sites", async ({ page }) => {
    await login(page, "client@demo.local");
    await page.goto("/clients");
    await expect(page.getByText("Résidence Les Tilleuls (fictif)").first()).toBeVisible();
    await expect(page.getByText("Laiterie du Val Clair (fictif)")).toHaveCount(0);
  });

  test("le technicien ne peut pas ouvrir les statistiques", async ({ page }) => {
    await login(page, "technicien@demo.local");
    await expectForbidden(page, "/stats");
  });

  test("le technicien conserve l'accès aux procédures, au patrimoine et aux anomalies", async ({
    page,
  }) => {
    await login(page, "technicien@demo.local");

    await page.goto("/procedures");
    await expect(page.getByRole("heading", { name: "Bibliothèque des procédures" })).toBeVisible();

    await page.goto("/equipment");
    await expect(
      page.getByRole("heading", { name: "Équipements et installations" }),
    ).toBeVisible();

    await page.goto("/anomalies");
    await expect(page.getByRole("heading", { name: "Anomalies", exact: true })).toBeVisible();
  });
});

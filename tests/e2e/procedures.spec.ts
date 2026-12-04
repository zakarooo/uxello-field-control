import { expect, test, type Page } from "@playwright/test";

const DEMO_PASSWORD = "Demo!2026";

async function login(page: Page, email: string) {
  await page.goto("/login");
  await page.getByLabel("Adresse e-mail").fill(email);
  await page.getByLabel("Mot de passe").fill(DEMO_PASSWORD);
  await page.getByRole("button", { name: "Se connecter" }).click();
  await page.waitForURL(/\/dashboard/);
}

test.describe("référentiel et checklists", () => {
  test("l'administrateur consulte une procédure publiée et génère une checklist", async ({
    page,
  }) => {
    await login(page, "admin@demo.local");

    await page.goto("/procedures");
    await expect(page.getByRole("heading", { name: "Bibliothèque des procédures" })).toBeVisible();
    await page.getByRole("link", { name: "PROC-SSI-001" }).click();
    await page.waitForURL(/\/procedures\/[0-9a-f-]+$/);
    await expect(page.getByRole("heading", { name: /Essai fonctionnel d'une installation SSI/ })).toBeVisible();

    await page.getByRole("link", { name: "v4" }).click();
    await page.waitForURL(/\/versions\/[0-9a-f-]+$/);
    await expect(page.getByRole("heading", { name: "Étapes de contrôle" })).toBeVisible();
    await expect(page.getByText("Contrôle de l'état de la centrale")).toBeVisible();
    await expect(page.getByText("Exemple fictif – validation métier requise").first()).toBeVisible();

    await page.goto("/work-orders/00000000-0000-4000-8000-000000000104");
    await expect(page.getByRole("heading", { name: "Checklists" })).toBeVisible();
    await page.getByRole("button", { name: /Générer les checklists/ }).click();
    await page.waitForLoadState("networkidle");
    await expect(page.getByText(/checklist\(s\) générée/)).toBeVisible();
    await expect(page.getByText("PROC-SSI-001").first()).toBeVisible();

    await page.goto("/procedures/categories");
    await expect(page.getByRole("heading", { name: "Familles d'équipements" })).toBeVisible();
    await expect(page.getByText("Système de sécurité incendie").first()).toBeVisible();
  });

  test("le technicien consulte les procédures mais ne gère pas le référentiel", async ({
    page,
  }) => {
    await login(page, "technicien@demo.local");

    await page.goto("/procedures");
    await expect(page.getByRole("heading", { name: "Bibliothèque des procédures" })).toBeVisible();
    await expect(page.getByRole("link", { name: "Nouvelle procédure" })).toHaveCount(0);

    await page.goto("/procedures/categories");
    await expect(page).toHaveURL(/\/forbidden/);
  });
});

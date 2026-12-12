import { expect, test, type Page } from "@playwright/test";

const DEMO_PASSWORD = "Demo!2026";

async function login(page: Page, email: string) {
  await page.goto("/login");
  await page.getByLabel("Adresse e-mail").fill(email);
  await page.getByLabel("Mot de passe").fill(DEMO_PASSWORD);
  await page.getByRole("button", { name: "Se connecter" }).click();
  await page.waitForURL(/\/dashboard/);
}

test.describe("administration des utilisateurs", () => {
  test("un administrateur crée puis suspend un compte local", async ({ page }) => {
    await login(page, "admin@demo.local");

    const suffix = Date.now().toString();
    const name = `Utilisateur E2E ${suffix}`;
    const email = `e2e-${suffix}@demo.local`;

    await page.goto("/admin/users/new");
    await expect(page.getByRole("heading", { name: "Nouvel utilisateur" })).toBeVisible();

    await page.getByLabel("Nom complet *").fill(name);
    await page.getByLabel("E-mail *").fill(email);
    await page.getByLabel("Fonction").fill("Compte de test E2E");
    await page.getByLabel("Mot de passe temporaire *").fill("Demo!2026X");
    await page.getByRole("checkbox", { name: /Technicien/ }).check();

    await page.getByRole("button", { name: "Créer l'utilisateur" }).click();
    await page.waitForURL(/\/admin\?success=/);
    await expect(page.getByText("Utilisateur créé.")).toBeVisible();

    await page.getByRole("link", { name }).click();
    await page.waitForURL(/\/admin\/users\/[0-9a-f-]+$/);
    await expect(page.getByRole("heading", { name })).toBeVisible();
    await expect(page.getByLabel("E-mail")).toHaveValue(email);

    await page.getByLabel("Statut *").selectOption("suspended");
    await page.getByRole("button", { name: "Enregistrer les modifications" }).click();
    await page.waitForURL(/success=/);
    await expect(page.getByText("Utilisateur mis à jour.")).toBeVisible();

    await page.goto("/admin");
    const row = page.getByRole("row", { name: new RegExp(name) });
    await expect(row).toBeVisible();
    await expect(row.getByText("Suspendu")).toBeVisible();
  });

  test("le technicien ne peut pas administrer les comptes", async ({ page }) => {
    await login(page, "technicien@demo.local");

    await page.goto("/admin/users/new");
    await expect(page).toHaveURL(/\/forbidden/);
    await expect(page.getByRole("heading", { name: "Accès non autorisé" })).toBeVisible();
  });
});

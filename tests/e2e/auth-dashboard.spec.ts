import { expect, test, type Page } from "@playwright/test";

const DEMO_PASSWORD = "Demo!2026";

async function login(page: Page, email: string) {
  await page.goto("/login");
  await page.getByLabel("Adresse e-mail").fill(email);
  await page.getByLabel("Mot de passe").fill(DEMO_PASSWORD);
  await page.getByRole("button", { name: "Se connecter" }).click();
  await page.waitForURL(/\/dashboard/);
}

test.describe("authentification et tableau de bord", () => {
  test("un administrateur accède au tableau de bord et aux données de démonstration", async ({
    page,
  }) => {
    await login(page, "admin@demo.local");

    await expect(page.getByRole("heading", { name: "Tableau de bord", exact: true })).toBeVisible();
    await expect(page.getByText("Prototype indépendant – non affilié à Uxello ou VINCI Energies").first()).toBeVisible();
    await expect(page.getByText("Maintenance préventive du réseau sprinkler")).toBeVisible();
    await expect(page.getByText("Défaut de supervision sur la centrale SSI").first()).toBeVisible();

    await page.getByRole("link", { name: "Administration" }).click();
    await expect(page.getByRole("heading", { name: "Administration", exact: true })).toBeVisible();
    await expect(page.getByText("Camille Rousseau").first()).toBeVisible();
    await expect(page.getByText("Journal d'audit récent")).toBeVisible();
  });

  test("un technicien ne voit que ses interventions et n'accède pas à l'administration", async ({
    page,
  }) => {
    await login(page, "technicien@demo.local");

    await page.goto("/work-orders");
    await expect(page.getByRole("heading", { name: "Interventions", exact: true })).toBeVisible();
    await expect(page.getByText("Maintenance préventive du réseau sprinkler").first()).toBeVisible();
    await expect(page.getByText("Contrôle du CMSI du hub logistique")).toHaveCount(0);
    await expect(page.getByText("Diagnostic d'un exutoire non motorisé")).toHaveCount(0);
    await expect(page.getByText("Vérification périodique du poste sprinkler froid")).toHaveCount(0);

    await page.goto("/admin");
    await expect(page).toHaveURL(/\/forbidden/);
    await expect(page.getByRole("heading", { name: "Accès non autorisé" })).toBeVisible();
  });

  test("un responsable client ne voit que son site", async ({ page }) => {
    await login(page, "client@demo.local");

    await page.goto("/clients");
    await expect(page.getByText("Résidence Les Tilleuls (fictif)").first()).toBeVisible();
    await expect(page.getByText("Laiterie du Val Clair (fictif)")).toHaveCount(0);
  });

  test("un visiteur non connecté est redirigé vers la connexion", async ({ page }) => {
    await page.goto("/dashboard");
    await expect(page).toHaveURL(/\/login/);
    await expect(page.getByRole("heading", { name: /Connexion à l'espace de pilotage/ })).toBeVisible();
  });

  test("un mot de passe invalide affiche une erreur sans ouvrir de session", async ({ page }) => {
    await page.goto("/login");
    await page.getByLabel("Adresse e-mail").fill("admin@demo.local");
    await page.getByLabel("Mot de passe").fill("mauvais-mot-de-passe");
    await page.getByRole("button", { name: "Se connecter" }).click();

    await expect(
      page.getByRole("alert").filter({ hasText: "Identifiants incorrects" }),
    ).toContainText("Identifiants incorrects");
    await expect(page).toHaveURL(/\/login/);
  });
});

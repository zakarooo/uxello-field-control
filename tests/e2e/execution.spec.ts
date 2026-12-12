import { expect, test, type Page } from "@playwright/test";

const DEMO_PASSWORD = "Demo!2026";
const WORK_ORDER_EXECUTION = "/work-orders/00000000-0000-4000-8000-000000000112/execute";

async function login(page: Page, email: string) {
  await page.goto("/login");
  await page.getByLabel("Adresse e-mail").fill(email);
  await page.getByLabel("Mot de passe").fill(DEMO_PASSWORD);
  await page.getByRole("button", { name: "Se connecter" }).click();
  await page.waitForURL(/\/dashboard/);
}

test.describe("exécution terrain", () => {
  test("le technicien saisit un contrôle et une mesure sur une intervention affectée", async ({
    page,
  }) => {
    await login(page, "technicien@demo.local");
    await page.goto(WORK_ORDER_EXECUTION);
    await expect(page.getByRole("heading", { name: "Exécution terrain" })).toBeVisible();
    await expect(page.getByText("Mode opératoire applicable").first()).toBeVisible();
    await expect(page.getByText("Contrôles historiques").first()).toBeVisible();

    const conforme = page.locator('input[name="result"][value="conforme"]').first();
    await conforme.check({ force: true });
    await page.getByRole("button", { name: "Enregistrer le contrôle" }).first().click();
    await page.waitForLoadState("networkidle");

    await expect(page.getByText("Conforme").first()).toBeVisible();
    await expect(page.locator('input[name="value"]').first()).toBeVisible();

    if ((await page.getByText(/bar/).count()) === 0) {
      await page.locator('input[name="value"]').first().fill("5");
      await page.locator('input[name="unit"]').first().fill("bar");
      await page.getByRole("button", { name: "Ajouter la mesure" }).first().click();
      await page.waitForLoadState("networkidle");
    }

    await expect(page.getByText(/5\.0000 bar/).first()).toBeVisible();
    await expect(page.getByText("Indéterminé").first()).toBeVisible();
  });

  test("le technicien ne peut pas exécuter une intervention non affectée", async ({ page }) => {
    await login(page, "technicien@demo.local");
    await page.goto("/work-orders/00000000-0000-4000-8000-000000000101/execute");
    await expect(page.getByText("Ressource introuvable")).toBeVisible();
  });
});

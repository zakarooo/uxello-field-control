import { expect, test, type Page } from "@playwright/test";

const DEMO_PASSWORD = "Demo!2026";
const PENDING_WORK_ORDER = "/work-orders/00000000-0000-4000-8000-000000000101";
const REJECT_WORK_ORDER = "/work-orders/00000000-0000-4000-8000-000000000110";

async function login(page: Page, email: string) {
  await page.goto("/login");
  await page.getByLabel("Adresse e-mail").fill(email);
  await page.getByLabel("Mot de passe").fill(DEMO_PASSWORD);
  await page.getByRole("button", { name: "Se connecter" }).click();
  await page.waitForURL(/\/dashboard/);
}

test.describe("validation, signature et rapport", () => {
  test("le validateur approuve, signe, clôture et télécharge le PDF", async ({ page }) => {
    await login(page, "qse@demo.local");
    await page.goto(PENDING_WORK_ORDER);

    await expect(page.getByRole("heading", { name: "Validation et restitution" })).toBeVisible();
    await page
      .getByPlaceholder("Commentaire de validation (obligatoire en cas de rejet)")
      .fill("Contrôles relus et validés pour la démonstration.");
    await page.getByRole("button", { name: "Approuver et signer" }).click();
    await page.waitForLoadState("networkidle");

    await expect(page.getByText("Validation enregistrée")).toBeVisible();
    await expect(page.getByText("Intervention validée : clôture possible")).toBeVisible();

    await page.getByRole("button", { name: "Clôturer l'intervention" }).click();
    await page.waitForLoadState("networkidle");
    await expect(page.getByText("Intervention clôturée")).toBeVisible();

    await page.getByRole("button", { name: "Générer le rapport PDF" }).click();
    await page.waitForLoadState("networkidle");
    await expect(page.getByText(/Rapport RPT-\d{4}-\d{4} généré/)).toBeVisible();

    const downloadLink = page.getByRole("link", { name: "Télécharger le PDF" }).first();
    await expect(downloadLink).toBeVisible();
    const href = await downloadLink.getAttribute("href");
    expect(href).toMatch(/^\/api\/reports\//);

    const response = await page.request.get(href!);
    expect(response.status()).toBe(200);
    expect(response.headers()["content-type"]).toContain("application/pdf");
    const body = await response.body();
    expect(body.subarray(0, 5).toString("ascii")).toBe("%PDF-");

    await page.goto("/reports");
    await expect(page.getByRole("heading", { name: "Rapports d'intervention" })).toBeVisible();
    await expect(page.getByText(/RPT-\d{4}-\d{4}/).first()).toBeVisible();
  });

  test("un rejet motivé renvoie l'intervention en cours", async ({ page }) => {
    await login(page, "qse@demo.local");
    await page.goto(REJECT_WORK_ORDER);

    await expect(page.getByRole("heading", { name: "Validation et restitution" })).toBeVisible();
    await page
      .getByPlaceholder("Commentaire de validation (obligatoire en cas de rejet)")
      .fill("Mesure manquante : intervention renvoyée au technicien.");
    await page.getByRole("button", { name: "Rejeter et renvoyer en cours" }).click();
    await page.waitForLoadState("networkidle");

    await expect(page.getByText("Validation refusée")).toBeVisible();
  });

  test("la validation et le rapport restent lisibles sur mobile 390 px", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await login(page, "qse@demo.local");
    await page.goto("/reports");
    await expect(page.getByRole("heading", { name: "Rapports d'intervention" })).toBeVisible();

    const dimensions = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      innerWidth: window.innerWidth,
    }));
    expect(dimensions.scrollWidth).toBeLessThanOrEqual(dimensions.innerWidth + 1);
  });
});

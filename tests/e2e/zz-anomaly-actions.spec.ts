import { expect, test, type Page } from "@playwright/test";

const DEMO_PASSWORD = "Demo!2026";
const WORK_ORDER_ID = "00000000-0000-4000-8000-000000000104";
const EQUIPMENT_ID = "00000000-0000-4000-8000-000000000062";

async function login(page: Page, email: string) {
  await page.goto("/login");
  await page.getByLabel("Adresse e-mail").fill(email);
  await page.getByLabel("Mot de passe").fill(DEMO_PASSWORD);
  await page.getByRole("button", { name: "Se connecter" }).click();
  await page.waitForURL(/\/dashboard/);
}

async function logout(page: Page) {
  await page.context().clearCookies();
  await page.goto("/login");
}

test.describe("cycle de vie des anomalies", () => {
  test("création, refus de rôle, résolution, validation QSE et clôture", async ({ page }) => {
    test.setTimeout(180_000);
    await login(page, "admin@demo.local");
    await page.goto(`/anomalies/new?workOrder=${WORK_ORDER_ID}&equipment=${EQUIPMENT_ID}`);

    await page.getByLabel("Titre *").fill("Anomalie E2E P0");
    await page.getByLabel("Gravité *").selectOption("critical");
    await page.getByLabel("Priorité *").selectOption("critical");
    await page
      .getByLabel("Description")
      .fill("Anomalie critique fictive créée par le test de cycle de vie.");
    await page.getByRole("button", { name: "Déclarer l'anomalie" }).click();
    await page.waitForURL(/\/anomalies\/[0-9a-f-]+$/);
    const anomalyUrl = page.url();

    await expect(page.getByRole("heading", { name: "Anomalie E2E P0" })).toBeVisible();
    await expect(page.getByText("Anomalie critique").first()).toBeVisible();

    await logout(page);
    await login(page, "technicien@demo.local");
    await page.goto(anomalyUrl);
    await expect(page.getByRole("button", { name: "Marquer résolue" })).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Valider la résolution" })).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Clôturer l'anomalie" })).toHaveCount(0);

    await logout(page);
    await login(page, "admin@demo.local");
    await page.goto(anomalyUrl);
    await page
      .getByLabel("Preuve de résolution")
      .fill("Preuve fictive de résolution validée par le test E2E.");
    await page.getByRole("button", { name: "Marquer résolue" }).click();
    await page.waitForLoadState("networkidle");

    await logout(page);
    await login(page, "qse@demo.local");
    await page.goto(anomalyUrl);
    await page.getByRole("button", { name: "Valider la résolution" }).click();
    await page.waitForLoadState("networkidle");
    await expect(page.getByText("Validée par").first()).toBeVisible();

    await logout(page);
    await login(page, "admin@demo.local");
    await page.goto(anomalyUrl);
    await page.getByRole("button", { name: "Clôturer l'anomalie" }).click();
    await page.waitForLoadState("networkidle");
    await expect(page.getByText("Anomalie clôturée.").first()).toBeVisible();
  });
});

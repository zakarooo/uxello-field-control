import { expect, test, type Page } from "@playwright/test";

const DEMO_PASSWORD = "Demo!2026";
const EXECUTION_URL = "/work-orders/00000000-0000-4000-8000-000000000112/execute";

async function login(page: Page, email: string) {
  await page.goto("/login");
  await page.getByLabel("Adresse e-mail").fill(email);
  await page.getByLabel("Mot de passe").fill(DEMO_PASSWORD);
  await page.getByRole("button", { name: "Se connecter" }).click();
  await page.waitForURL(/\/dashboard/);
}

const png = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAusB9Y9Z4xQAAAAASUVORK5CYII=",
  "base64",
);

test.describe("fiches intelligentes", () => {
  test("mobile : commentaire proposé, photo et lien anomalie prérempli", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await login(page, "technicien@demo.local");
    await page.goto(EXECUTION_URL);
    await expect(page.getByRole("heading", { name: "Exécution terrain" })).toBeVisible();

    const nonConforme = page.locator('input[name="result"][value="non_conforme"]').first();
    await nonConforme.check({ force: true });
    const comment = page.locator('textarea[name="comment"]').first();
    await expect(comment).toHaveValue(/Une anomalie a été constatée/);
    await page.getByRole("button", { name: "Enregistrer le contrôle" }).first().click();
    await page.waitForLoadState("networkidle");

    const photoInput = page.locator('input[name="photo"]').first();
    const uploadButton = page
      .getByRole("button", { name: "Ajouter la photo ou le document" })
      .first();
    await photoInput.setInputFiles({
      name: "preuve-terrain.png",
      mimeType: "image/png",
      buffer: png,
    });
    await uploadButton.click();
    await page.waitForLoadState("networkidle");
    if ((await page.getByRole("img", { name: "preuve-terrain.png" }).count()) === 0) {
      await photoInput.setInputFiles({
        name: "preuve-terrain.png",
        mimeType: "image/png",
        buffer: png,
      });
      await uploadButton.click();
      await page.waitForLoadState("networkidle");
    }
    await expect(page.getByRole("img", { name: "preuve-terrain.png" }).first()).toBeVisible();

    await page.getByRole("link", { name: "Déclarer une anomalie" }).first().click();
    await expect(page.getByRole("heading", { name: "Nouvelle anomalie" })).toBeVisible();
    await expect(page.getByLabel("Titre *")).toHaveValue(/Non-conformité/);
    await expect(page.getByLabel("Description")).toHaveValue(/Contrôle non conforme/);
    await expect(page.getByLabel("Gravité *")).toHaveValue(/low|medium|high|critical/);

    const dimensions = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      innerWidth: window.innerWidth,
    }));
    expect(dimensions.scrollWidth).toBeLessThanOrEqual(dimensions.innerWidth + 1);
  });

  test("la clôture est refusée sans photo et signature obligatoires", async ({ page }) => {
    await login(page, "technicien@demo.local");
    await page.goto(EXECUTION_URL);

    const resultInputs = page.locator('input[name="result"][value="conforme"]');
    const count = await resultInputs.count();
    for (let index = 0; index < count; index += 1) {
      await resultInputs.nth(index).check({ force: true });
      await page.getByRole("button", { name: "Enregistrer le contrôle" }).nth(index).click();
      await page.waitForLoadState("networkidle");
    }

    await page.getByRole("button", { name: /Terminer et envoyer/ }).click();
    await page.waitForLoadState("networkidle");
    await expect(page.getByText(/photo.*obligatoire|signature.*requise/i)).toBeVisible();
  });

  test("trace une demande de fiche manquante sans sélection arbitraire", async ({ page }) => {
    await login(page, "admin@demo.local");
    await page.goto("/work-orders/00000000-0000-4000-8000-000000000113");
    await expect(
      page.getByText("Équipements sans fiche applicable", { exact: false }),
    ).toBeVisible();
    const requestForm = page
      .locator("form")
      .filter({ has: page.getByRole("button", { name: /Demander la fiche/ }) })
      .first();
    await requestForm.getByPlaceholder(/Précision pour la fiche manquante/).fill(
      "Fiche corrective attendue pour cet équipement.",
    );
    await page.getByRole("button", { name: /Demander la fiche/ }).first().click();
    await page.waitForLoadState("networkidle");
    await expect(page.getByText("Demande de fiche enregistrée")).toBeVisible();
    await expect(page.getByText(/Demande ouverte/).first()).toBeVisible();
  });
});

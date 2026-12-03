import { expect, test, type Page } from "@playwright/test";

const DEMO_PASSWORD = "Demo!2026";

async function login(page: Page, email: string) {
  await page.goto("/login");
  await page.getByLabel("Adresse e-mail").fill(email);
  await page.getByLabel("Mot de passe").fill(DEMO_PASSWORD);
  await page.getByRole("button", { name: "Se connecter" }).click();
  await page.waitForURL(/\/dashboard/);
}

test.describe("clients, patrimoine et documents", () => {
  test("l'administrateur consulte le patrimoine, le QR code et un document privé", async ({
    page,
  }) => {
    await login(page, "admin@demo.local");

    await page.goto("/clients");
    await page.getByRole("link", { name: "Laiterie du Val Clair (fictif)" }).first().click();
    await expect(page.getByRole("heading", { name: "Laiterie du Val Clair (fictif)" })).toBeVisible();
    await expect(page.getByText("Sites").first()).toBeVisible();

    await page.getByRole("link", { name: "Site de production Val Clair (fictif)" }).click();
    await expect(page.getByRole("heading", { name: "Site de production Val Clair (fictif)" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Bâtiments et zones" })).toBeVisible();

    await page.getByRole("link", { name: "SPR-VAL-001" }).click();
    await expect(page.getByRole("heading", { name: /Sprinkler/ })).toBeVisible();
    await expect(page.getByRole("img", { name: /QR code de l'équipement/ })).toBeVisible();
    await expect(page.getByText("Historique de l'équipement")).toBeVisible();
    await expect(page.getByText("Plan d'accès fictif du local sprinkler").first()).toBeVisible();

    const documentResponse = await page.context().request.get(
      "/api/documents/00000000-0000-4000-8000-000000000900",
    );
    expect(documentResponse.status()).toBe(200);
    expect(documentResponse.headers()["content-type"]).toContain("text/plain");
    expect(await documentResponse.text()).toContain("Document fictif de démonstration");

    await page.goto("/e/qr-spr-val-001");
    await expect(page).toHaveURL(/\/equipment\/00000000-0000-4000-8000-000000000060/);
  });

  test("le technicien consulte le patrimoine mais ne peut pas le modifier", async ({ page }) => {
    await login(page, "technicien@demo.local");

    await page.goto("/equipment");
    await expect(page.getByRole("heading", { name: "Équipements et installations" })).toBeVisible();
    await expect(page.getByRole("link", { name: "Nouvel équipement" })).toHaveCount(0);

    await page.goto("/equipment/00000000-0000-4000-8000-000000000060");
    await expect(page.getByRole("heading", { name: /Sprinkler/ })).toBeVisible();
    await expect(page.getByRole("link", { name: "Modifier" })).toHaveCount(0);
    await expect(page.getByText("Ajouter un document privé")).toHaveCount(0);

    await page.goto("/clients/new");
    await expect(page).toHaveURL(/\/forbidden/);
  });
});

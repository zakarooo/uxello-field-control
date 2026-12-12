import { expect, test } from "@playwright/test";

test.describe("exploitation", () => {
  test("la sonde de santé confirme la base et le stockage", async ({ request }) => {
    const response = await request.get("/api/health");
    expect(response.status()).toBe(200);
    const body = (await response.json()) as {
      status: string;
      checks: { database: string; storage: string };
    };
    expect(body.status).toBe("ok");
    expect(body.checks.database).toBe("ok");
    expect(["local", "s3"]).toContain(body.checks.storage);
    expect(response.headers()["cache-control"]).toBe("no-store");
  });

  test("les en-têtes de sécurité sont présents", async ({ request }) => {
    const response = await request.get("/login");
    expect(response.headers()["x-content-type-options"]).toBe("nosniff");
    expect(response.headers()["x-frame-options"]).toBe("DENY");
    expect(response.headers()["referrer-policy"]).toBe("strict-origin-when-cross-origin");
    expect(response.headers()["content-security-policy"]).toContain("default-src 'self'");
  });
});

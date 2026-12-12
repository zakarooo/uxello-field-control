import { describe, expect, it } from "vitest";
import nextConfig from "../../next.config";

describe("en-têtes de sécurité HTTP", () => {
  it("applique les en-têtes de base à toutes les routes", async () => {
    const rules = await nextConfig.headers?.();
    expect(rules).toBeDefined();
    const rule = rules?.[0];
    expect(rule?.source).toBe("/(.*)");

    const values = Object.fromEntries((rule?.headers ?? []).map((header) => [header.key, header.value]));
    expect(values["X-Content-Type-Options"]).toBe("nosniff");
    expect(values["Referrer-Policy"]).toBe("strict-origin-when-cross-origin");
    expect(values["X-Frame-Options"]).toBe("DENY");
    expect(values["Cross-Origin-Opener-Policy"]).toBe("same-origin");
    expect(values["Permissions-Policy"]).toContain("camera=()");
    expect(values["Strict-Transport-Security"]).toContain("max-age=31536000");
    expect(values["Content-Security-Policy"]).toContain("default-src 'self'");
    expect(values["Content-Security-Policy"]).toContain("object-src 'none'");
    expect(values["Content-Security-Policy"]).toContain("frame-ancestors 'none'");
  });

  it("désactive l'en-tête X-Powered-By", () => {
    expect(nextConfig.poweredByHeader).toBe(false);
  });
});

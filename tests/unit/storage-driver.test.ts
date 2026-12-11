import { afterEach, describe, expect, it, vi } from "vitest";
import { getStorageDriver } from "@/server/storage";
import { buildStorageKey } from "@/server/storage/core";

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("sélection du driver de stockage", () => {
  it("utilise le stockage local par défaut", () => {
    vi.stubEnv("STORAGE_DRIVER", "");
    expect(getStorageDriver()).toBe("local");
  });

  it("accepte le driver S3-compatible", () => {
    vi.stubEnv("STORAGE_DRIVER", "s3");
    expect(getStorageDriver()).toBe("s3");
  });

  it("refuse un driver inconnu", () => {
    vi.stubEnv("STORAGE_DRIVER", "ftp");
    expect(() => getStorageDriver()).toThrow(/STORAGE_DRIVER invalide/);
  });

  it("refuse le stockage local sur Vercel", () => {
    vi.stubEnv("STORAGE_DRIVER", "");
    vi.stubEnv("VERCEL", "1");
    expect(() => getStorageDriver()).toThrow(/Vercel/);
  });

  it("autorise le stockage local hors Vercel", () => {
    vi.stubEnv("STORAGE_DRIVER", "");
    vi.stubEnv("VERCEL", "0");
    expect(getStorageDriver()).toBe("local");
  });

  it("génère une clé préfixée par l'organisation sans traversée", () => {
    const key = buildStorageKey("org-123", "pdf");
    expect(key).toMatch(/^org-123\/[0-9a-f-]+\.pdf$/);
    expect(key).not.toContain("..");
  });
});

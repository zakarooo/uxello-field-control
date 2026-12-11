import { afterEach, describe, expect, it, vi } from "vitest";

const secret = "x".repeat(32);

function stubEnv(overrides: Record<string, string> = {}) {
  const values: Record<string, string> = {
    DATABASE_URL: "postgres://user:pass@localhost:5432/uxello",
    BETTER_AUTH_SECRET: secret,
    BETTER_AUTH_URL: "https://app.example.com",
    STORAGE_DRIVER: "local",
    S3_BUCKET: "",
    S3_ACCESS_KEY_ID: "",
    S3_SECRET_ACCESS_KEY: "",
    AWS_ACCESS_KEY_ID: "",
    AWS_SECRET_ACCESS_KEY: "",
    NEON_BUCKET: "",
    ...overrides,
  };
  for (const [key, value] of Object.entries(values)) vi.stubEnv(key, value);
}

async function loadEnv() {
  vi.resetModules();
  return import("@/lib/env");
}

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("validation de la configuration", () => {
  it("accepte une configuration locale minimale", async () => {
    stubEnv();
    const { getEnv } = await loadEnv();

    const parsed = getEnv();
    expect(parsed.STORAGE_DRIVER).toBe("local");
    expect(parsed.BETTER_AUTH_URL).toBe("https://app.example.com");
  });

  it("refuse un secret d'authentification trop court", async () => {
    stubEnv({ BETTER_AUTH_SECRET: "trop-court" });
    const { getEnv } = await loadEnv();

    expect(() => getEnv()).toThrow(/BETTER_AUTH_SECRET/);
  });

  it("refuse le driver s3 sans bucket ni identifiants", async () => {
    stubEnv({ STORAGE_DRIVER: "s3" });
    const { getEnv } = await loadEnv();

    expect(() => getEnv()).toThrow(/Stockage s3 incomplet/);
  });

  it("accepte le driver s3 avec les variables S3 dédiées", async () => {
    stubEnv({
      STORAGE_DRIVER: "s3",
      S3_BUCKET: "uxello-documents",
      S3_ACCESS_KEY_ID: "access",
      S3_SECRET_ACCESS_KEY: "secret",
    });
    const { getEnv } = await loadEnv();

    expect(() => getEnv()).not.toThrow();
  });

  it("accepte les variables AWS et NEON_BUCKET injectées par Neon", async () => {
    stubEnv({
      STORAGE_DRIVER: "s3",
      NEON_BUCKET: "uxello-documents",
      AWS_ACCESS_KEY_ID: "access",
      AWS_SECRET_ACCESS_KEY: "secret",
    });
    const { getEnv } = await loadEnv();

    expect(() => getEnv()).not.toThrow();
  });

  it("refuse un driver de stockage inconnu", async () => {
    stubEnv({ STORAGE_DRIVER: "ftp" });
    const { getEnv } = await loadEnv();

    expect(() => getEnv()).toThrow(/STORAGE_DRIVER/);
  });
});

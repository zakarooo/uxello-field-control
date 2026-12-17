import { existsSync, readFileSync } from "node:fs";
import { loadEnvFile } from "node:process";

const dsnFile = process.env.UXELLO_TEST_DSN_FILE;
if (dsnFile) {
  const dsn = readFileSync(dsnFile, "utf8").trim();
  process.env.DATABASE_URL = dsn;
  process.env.TEST_DATABASE_URL = dsn;
  process.env.APP_ENV = "test";
  process.env.BETTER_AUTH_SECRET = "uxello-test-only-placeholder-secret-0000000000000000";
} else {
  if (!existsSync(".env.local")) {
    throw new Error("UXELLO_TEST_DSN_FILE ou .env.local est requis pour les tests d'intégration.");
  }
  loadEnvFile(".env.local");
  if (!process.env.TEST_DATABASE_URL) {
    throw new Error("TEST_DATABASE_URL est requis pour les tests d'intégration.");
  }
  process.env.DATABASE_URL = process.env.TEST_DATABASE_URL;
  process.env.APP_ENV = "test";
}
import { loadEnvFile } from "node:process";

loadEnvFile(".env.local");

// Les services applicatifs utilisent le singleton @/db, alimenté par DATABASE_URL.
// En intégration, on le fait pointer vers la base de test préalablement migrée.
if (!process.env.TEST_DATABASE_URL) {
  throw new Error("TEST_DATABASE_URL est requis pour les tests d'intégration.");
}
process.env.DATABASE_URL = process.env.TEST_DATABASE_URL;
process.env.APP_ENV = "test";

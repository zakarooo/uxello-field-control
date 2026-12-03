import { loadEnvFile } from "node:process";
import { sql } from "drizzle-orm";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { createDatabase } from "../src/db/client";

loadEnvFile(".env.local");

const connectionString = process.env.TEST_DATABASE_URL;
if (!connectionString) {
  throw new Error("TEST_DATABASE_URL est requis pour préparer la base de test.");
}

const { pool, db } = createDatabase(connectionString);

try {
  console.log("Réinitialisation de la base de test…");
  await db.execute(sql`DROP SCHEMA IF EXISTS public CASCADE`);
  await db.execute(sql`DROP SCHEMA IF EXISTS drizzle CASCADE`);
  await db.execute(sql`CREATE SCHEMA public`);
  await migrate(db, { migrationsFolder: "./drizzle" });
  console.log("Base de test migrée.");
} finally {
  await pool.end();
}

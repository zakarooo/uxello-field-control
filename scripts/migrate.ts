import { loadEnvFile } from "node:process";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { createDatabase } from "../src/db/client";

loadEnvFile(".env.local");

const connectionString = process.env.MIGRATION_DATABASE_URL;
if (!connectionString) {
  throw new Error("MIGRATION_DATABASE_URL est requis.");
}

const { pool, db } = createDatabase(connectionString);

try {
  console.log("Application des migrations…");
  await migrate(db, { migrationsFolder: "./drizzle" });
  console.log("Migrations appliquées.");
} finally {
  await pool.end();
}

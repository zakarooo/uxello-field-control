import { migrate } from "drizzle-orm/node-postgres/migrator";
import { createDatabase } from "../src/db/client";
import { loadScriptEnv } from "./env-file";

loadScriptEnv();

const connectionString =
  process.env.MIGRATION_DATABASE_URL ??
  process.env.DATABASE_URL_UNPOOLED ??
  process.env.DATABASE_URL;
if (!connectionString) {
  throw new Error("MIGRATION_DATABASE_URL, DATABASE_URL_UNPOOLED ou DATABASE_URL est requis.");
}

const { pool, db } = createDatabase(connectionString);

try {
  console.log("Application des migrations…");
  await migrate(db, { migrationsFolder: "./drizzle" });
  console.log("Migrations appliquées.");
} finally {
  await pool.end();
}

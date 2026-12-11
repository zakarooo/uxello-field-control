import { sql } from "drizzle-orm";
import { createDatabase } from "../src/db/client";
import { loadScriptEnv } from "./env-file";

const envFile = loadScriptEnv();
const connectionString =
  process.env.MIGRATION_DATABASE_URL ??
  process.env.DATABASE_URL_UNPOOLED ??
  process.env.DATABASE_URL;
if (!connectionString) {
  throw new Error("MIGRATION_DATABASE_URL, DATABASE_URL_UNPOOLED ou DATABASE_URL est requis.");
}

const expectedTables = [
  "technical_domains",
  "procedure_phases",
  "procedure_risks",
  "procedure_safety_measures",
  "procedure_resources",
  "procedure_reviews",
];

const expectedTriggers = [
  "procedure_phases_immutability",
  "procedure_risks_immutability",
  "procedure_safety_measures_immutability",
  "procedure_resources_immutability",
  "procedure_reviews_immutability",
];

const { pool, db } = createDatabase(connectionString);

try {
  const tables = await db.execute<{ table_name: string }>(
    sql`select table_name from information_schema.tables where table_schema = 'public'`,
  );
  const tableNames = new Set(tables.rows.map((row) => row.table_name));
  const missingTables = expectedTables.filter((table) => !tableNames.has(table));

  const triggers = await db.execute<{ tgname: string }>(
    sql`select tgname from pg_trigger where not tgisinternal`,
  );
  const triggerNames = new Set(triggers.rows.map((row) => row.tgname));
  const missingTriggers = expectedTriggers.filter((trigger) => !triggerNames.has(trigger));

  const migrations = await db.execute<{ count: number }>(
    sql`select count(*)::int as count from drizzle.__drizzle_migrations`,
  );

  console.log(`Fichier d'environnement : ${envFile}`);
  console.log(`Migrations appliquées : ${migrations.rows[0]?.count ?? 0}`);
  console.log(
    missingTables.length === 0
      ? "Tables modes opératoires : OK"
      : `Tables manquantes : ${missingTables.join(", ")}`,
  );
  console.log(
    missingTriggers.length === 0
      ? "Triggers d'immuabilité : OK"
      : `Triggers manquants : ${missingTriggers.join(", ")}`,
  );

  if (missingTables.length > 0 || missingTriggers.length > 0) process.exitCode = 1;
} finally {
  await pool.end();
}

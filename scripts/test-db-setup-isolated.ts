import { readFileSync } from "node:fs";
import { Client } from "pg";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { createDatabase } from "../src/db/client";

const dsnFile = process.env.UXELLO_TEST_DSN_FILE;
const expectedCluster = process.env.UXELLO_TEST_CLUSTER_ID;
if (!dsnFile) throw new Error("UXELLO_TEST_DSN_FILE est requis.");
if (!expectedCluster) throw new Error("UXELLO_TEST_CLUSTER_ID est requis.");

for (const variable of [
  "DATABASE_URL",
  "DATABASE_URL_UNPOOLED",
  "MIGRATION_DATABASE_URL",
  "DEMO_DATABASE_URL",
  "PROD_DATABASE_URL",
  "NEON_DATABASE_URL",
]) {
  if (process.env[variable]) throw new Error(`Variable interdite : ${variable}`);
}

const dsn = readFileSync(dsnFile, "utf8").trim();
const client = new Client({ connectionString: dsn });
await client.connect();
try {
  const { rows } = await client.query(`
    select current_database() as database,
           current_user as username,
           current_setting('cluster_name', true) as cluster_name,
           (select system_identifier::text from pg_control_system()) as cluster_id,
           (select rolsuper from pg_roles where rolname = current_user) as is_super,
           (select rolcreatedb from pg_roles where rolname = current_user) as createdb,
           (select rolcreaterole from pg_roles where rolname = current_user) as createrole,
           (select rolreplication from pg_roles where rolname = current_user) as replication,
           (select rolbypassrls from pg_roles where rolname = current_user) as bypassrls,
           (select rolinherit from pg_roles where rolname = current_user) as inherit,
           (select count(*)::int from pg_auth_members where member = (select oid from pg_roles where rolname = current_user)) as memberships,
           (select count(*)::int from pg_database where datname <> current_database() and datallowconn and has_database_privilege(current_user, datname, 'CONNECT')) as other_databases
  `);
  const row = rows[0];
  if (!row) throw new Error("Identité illisible.");
  if (row.database !== "uxello_test") throw new Error(`Base inattendue : ${row.database}`);
  if (row.username !== "uxello_test_runner") throw new Error(`Rôle inattendu : ${row.username}`);
  if (row.cluster_name !== "uxello-test") throw new Error(`Cluster inattendu : ${row.cluster_name}`);
  if (row.cluster_id !== expectedCluster) throw new Error("Identité de cluster non conforme.");
  if (row.is_super || row.createdb || row.createrole || row.replication || row.bypassrls || row.inherit || row.memberships !== 0 || row.other_databases !== 0) {
    throw new Error("Privilèges ou accès interdits.");
  }
} finally {
  await client.end();
}

const { pool, db } = createDatabase(dsn);
try {
  await migrate(db, { migrationsFolder: "./drizzle" });
  console.log("TEST_DB_SETUP_OK");
} finally {
  await pool.end();
}
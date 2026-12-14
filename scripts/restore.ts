import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { join, resolve } from "node:path";
import {
  assertRestorableTarget,
  describeConnection,
  diffRowCounts,
  parseDatabaseUrl,
} from "./backup-utils";
import { collectRowCounts, type RowCountSnapshot } from "./backup-db";
import { loadScriptEnv } from "./env-file";

type BackupMetadata = {
  file: string;
  createdAt: string;
  connection: string;
  sha256: string;
  migrations: RowCountSnapshot["migrations"];
  rowCounts: Record<string, number>;
};

function argValue(name: string): string | undefined {
  const args = process.argv.slice(2);
  const index = args.indexOf(name);
  if (index >= 0 && args[index + 1]) return args[index + 1];
  const inline = args.find((arg) => arg.startsWith(`${name}=`));
  return inline ? inline.slice(name.length + 1) : undefined;
}

function hasFlag(name: string): boolean {
  return process.argv.slice(2).includes(name);
}

function resolvePgBin(): string {
  const candidates = [
    process.env.PG_BIN,
    "C:\\Program Files\\PostgreSQL\\15\\bin",
    "C:\\Program Files\\PostgreSQL\\16\\bin",
  ].filter((candidate): candidate is string => Boolean(candidate));

  for (const directory of candidates) {
    if (existsSync(join(directory, "pg_restore.exe"))) return directory;
    if (existsSync(join(directory, "pg_restore"))) return directory;
  }

  const probe = spawnSync("pg_restore", ["--version"], { encoding: "utf8" });
  if (probe.status === 0) return "";

  throw new Error(
    "pg_restore introuvable. Installez PostgreSQL ou définissez PG_BIN vers le dossier bin.",
  );
}

function executable(pgBin: string, name: string): string {
  if (!pgBin) return name;
  const windows = join(pgBin, `${name}.exe`);
  if (existsSync(windows)) return windows;
  return join(pgBin, name);
}

function latestBackup(outDir: string): string {
  const directory = resolve(outDir);
  if (!existsSync(directory)) throw new Error(`Dossier de sauvegardes introuvable : ${directory}`);
  const files = readdirSync(directory)
    .filter((file) => file.endsWith(".dump"))
    .map((file) => join(directory, file))
    .sort((a, b) => statSync(b).mtimeMs - statSync(a).mtimeMs);
  if (!files[0]) throw new Error("Aucune sauvegarde .dump dans le dossier.");
  return files[0];
}

const envFile = loadScriptEnv();
const targetEnvName = argValue("--target") ?? "RESTORE_DATABASE_URL";
const outDir = argValue("--out-dir") ?? process.env.BACKUP_DIR ?? "backups";
const fileArgument = argValue("--file");
const backupPath = resolve(fileArgument ?? latestBackup(outDir));
const metadataPath = `${backupPath}.json`;

if (!existsSync(backupPath)) throw new Error(`Sauvegarde introuvable : ${backupPath}`);
if (!existsSync(metadataPath)) {
  throw new Error(`Métadonnées introuvables : ${metadataPath}. Restauration refusée.`);
}

const metadata = JSON.parse(readFileSync(metadataPath, "utf8")) as BackupMetadata;
const sha256 = createHash("sha256").update(readFileSync(backupPath)).digest("hex");
if (sha256 !== metadata.sha256) {
  throw new Error("Empreinte SHA-256 incohérente : sauvegarde corrompue ou modifiée.");
}

const targetUrl = process.env[targetEnvName];
assertRestorableTarget({
  confirmed: hasFlag("--confirm"),
  appEnv: process.env.APP_ENV,
  targetEnvName,
  targetUrl,
  sourceUrl: process.env.DATABASE_URL_UNPOOLED ?? process.env.DATABASE_URL,
  allowNeon: hasFlag("--allow-neon"),
});

const pgBin = resolvePgBin();
const location = parseDatabaseUrl(targetUrl as string);

console.log(`Restauration de ${metadata.file}`);
console.log(`Sauvegarde du ${metadata.createdAt} (${metadata.connection})`);
console.log(`Cible : ${describeConnection(targetUrl as string)}`);
console.log(`Environnement chargé : ${envFile}`);

const restore = spawnSync(
  executable(pgBin, "pg_restore"),
  [
    "--host",
    location.host,
    "--port",
    location.port,
    "--username",
    location.user,
    "--dbname",
    location.database,
    "--clean",
    "--if-exists",
    "--no-owner",
    "--no-privileges",
    "--single-transaction",
    "--exit-on-error",
    backupPath,
  ],
  {
    env: {
      ...process.env,
      PGPASSWORD: location.password,
      ...(location.sslmode ? { PGSSLMODE: location.sslmode } : {}),
    },
    encoding: "utf8",
  },
);
if (restore.status !== 0) {
  throw new Error(`pg_restore a échoué (code ${restore.status}). ${restore.stderr?.trim() ?? ""}`);
}

const restored = await collectRowCounts(targetUrl as string);
const differences = diffRowCounts(metadata.rowCounts, restored.counts);
const migrationMismatch =
  metadata.migrations && restored.migrations
    ? metadata.migrations.count !== restored.migrations.count
    : false;

if (differences.length > 0 || migrationMismatch) {
  console.error("Restauration incohérente.");
  if (migrationMismatch) {
    console.error(
      `Migrations : attendu ${metadata.migrations?.count}, obtenu ${restored.migrations?.count}.`,
    );
  }
  for (const difference of differences.slice(0, 20)) {
    console.error(
      `Table ${difference.table} : attendu ${difference.expected}, obtenu ${difference.actual}.`,
    );
  }
  process.exitCode = 1;
} else {
  const rows = Object.values(metadata.rowCounts).reduce((sum, value) => sum + value, 0);
  console.log("Restauration vérifiée.");
  console.log(`Tables comparées : ${Object.keys(metadata.rowCounts).length}`);
  console.log(`Lignes restaurées : ${rows}`);
  console.log(`Migrations : ${metadata.migrations?.count ?? "non vérifiées"}`);
}

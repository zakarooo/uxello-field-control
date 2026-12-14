import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, renameSync, rmSync, statSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import {
  buildBackupFileName,
  describeConnection,
  parseDatabaseUrl,
} from "./backup-utils";
import { collectRowCounts } from "./backup-db";
import { loadScriptEnv } from "./env-file";

type BackupMetadata = {
  file: string;
  createdAt: string;
  label: string;
  connection: string;
  format: "custom";
  bytes: number;
  sha256: string;
  pgDumpVersion: string;
  migrations: { count: number; lastCreatedAt: number | null } | null;
  rowCounts: Record<string, number>;
};

function argValue(name: string): string | undefined {
  const args = process.argv.slice(2);
  const index = args.indexOf(name);
  if (index >= 0 && args[index + 1]) return args[index + 1];
  const inline = args.find((arg) => arg.startsWith(`${name}=`));
  return inline ? inline.slice(name.length + 1) : undefined;
}

function resolvePgBin(): string {
  const candidates = [
    process.env.PG_BIN,
    "C:\\Program Files\\PostgreSQL\\15\\bin",
    "C:\\Program Files\\PostgreSQL\\16\\bin",
  ].filter((candidate): candidate is string => Boolean(candidate));

  for (const directory of candidates) {
    const candidate = join(directory, "pg_dump.exe");
    if (existsSync(candidate)) return directory;
    const unixCandidate = join(directory, "pg_dump");
    if (existsSync(unixCandidate)) return directory;
  }

  const probe = spawnSync("pg_dump", ["--version"], { encoding: "utf8" });
  if (probe.status === 0) return "";

  throw new Error(
    "pg_dump introuvable. Installez PostgreSQL ou définissez PG_BIN vers le dossier bin.",
  );
}

function executable(pgBin: string, name: string): string {
  if (!pgBin) return name;
  const windows = join(pgBin, `${name}.exe`);
  if (existsSync(windows)) return windows;
  return join(pgBin, name);
}

function pgEnv(rawUrl: string): NodeJS.ProcessEnv {
  const location = parseDatabaseUrl(rawUrl);
  return {
    ...process.env,
    PGPASSWORD: location.password,
    ...(location.sslmode ? { PGSSLMODE: location.sslmode } : {}),
  };
}

function connectionArgs(rawUrl: string): string[] {
  const location = parseDatabaseUrl(rawUrl);
  return [
    "--host",
    location.host,
    "--port",
    location.port,
    "--username",
    location.user,
    "--dbname",
    location.database,
  ];
}

function sha256File(file: string): string {
  return createHash("sha256").update(readFileSync(file)).digest("hex");
}

const envFile = loadScriptEnv();
const sourceUrl =
  process.env.BACKUP_DATABASE_URL ??
  process.env.MIGRATION_DATABASE_URL ??
  process.env.DATABASE_URL_UNPOOLED ??
  process.env.DATABASE_URL;
if (!sourceUrl) {
  throw new Error(
    "BACKUP_DATABASE_URL, MIGRATION_DATABASE_URL, DATABASE_URL_UNPOOLED ou DATABASE_URL est requis.",
  );
}

const now = new Date();
const label = argValue("--label") ?? process.env.APP_ENV ?? "database";
const outDir = resolve(argValue("--out-dir") ?? process.env.BACKUP_DIR ?? "backups");
mkdirSync(outDir, { recursive: true });

const fileName = buildBackupFileName(label, now);
const finalPath = join(outDir, fileName);
const tempPath = `${finalPath}.part`;
const pgBin = resolvePgBin();
const dumpVersion = spawnSync(executable(pgBin, "pg_dump"), ["--version"], {
  encoding: "utf8",
}).stdout?.trim();

console.log(`Sauvegarde de ${describeConnection(sourceUrl)}`);
console.log(`Fichier cible : ${finalPath}`);

const dump = spawnSync(
  executable(pgBin, "pg_dump"),
  [
    ...connectionArgs(sourceUrl),
    "--format=custom",
    "--compress=9",
    "--no-owner",
    "--no-privileges",
    "--file",
    tempPath,
  ],
  { env: pgEnv(sourceUrl), encoding: "utf8" },
);
if (dump.status !== 0) {
  rmSync(tempPath, { force: true });
  const detail = dump.stderr?.trim() ?? "";
  const versionMismatch = /version du serveur|server version/i.test(detail);
  throw new Error(
    versionMismatch
      ? `pg_dump ${dumpVersion ?? ""} est plus ancien que le serveur. Installez un client PostgreSQL de même version majeure (PG_BIN ou PATH). ${detail}`
      : `pg_dump a échoué (code ${dump.status}). ${detail}`,
  );
}

const verify = spawnSync(executable(pgBin, "pg_restore"), ["--list", tempPath], {
  env: pgEnv(sourceUrl),
  encoding: "utf8",
});
if (verify.status !== 0) {
  rmSync(tempPath, { force: true });
  throw new Error(`Le dump est illisible par pg_restore. ${verify.stderr?.trim() ?? ""}`);
}

const bytes = statSync(tempPath).size;
if (bytes === 0) {
  rmSync(tempPath, { force: true });
  throw new Error("Le dump généré est vide.");
}

let counts: Record<string, number>;
let migrations: BackupMetadata["migrations"];
try {
  const collected = await collectRowCounts(sourceUrl);
  counts = collected.counts;
  migrations = collected.migrations;
} catch (error) {
  rmSync(tempPath, { force: true });
  throw error;
}

renameSync(tempPath, finalPath);
const sha256 = sha256File(finalPath);

const metadata: BackupMetadata = {
  file: fileName,
  createdAt: now.toISOString(),
  label,
  connection: describeConnection(sourceUrl),
  format: "custom",
  bytes,
  sha256,
  pgDumpVersion: dumpVersion ?? "inconnue",
  migrations,
  rowCounts: counts,
};
try {
  writeFileSync(
    join(outDir, `${fileName}.json`),
    `${JSON.stringify(metadata, null, 2)}\n`,
    "utf8",
  );
} catch (error) {
  rmSync(finalPath, { force: true });
  throw error;
}

console.log("Sauvegarde terminée.");
console.log(`Taille : ${(bytes / 1024 / 1024).toFixed(2)} Mo`);
console.log(`SHA-256 : ${sha256}`);
console.log(`Migrations : ${migrations?.count ?? "inconnu"}`);
console.log(`Tables sauvegardées : ${Object.keys(counts).length}`);
console.log(`Environnement chargé : ${envFile}`);

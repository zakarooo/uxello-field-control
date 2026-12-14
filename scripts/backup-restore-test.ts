import { spawnSync } from "node:child_process";
import { existsSync, rmSync } from "node:fs";
import { resolve } from "node:path";
import { loadScriptEnv } from "./env-file";

/**
 * Exercice de restauration :
 * 1. sauvegarde de la base de développement ;
 * 2. restauration dans la base de test ;
 * 3. comparaison des comptes de lignes table par table.
 *
 * La base de test est écrasée : elle est réinitialisée avant chaque campagne
 * d'intégration, et cet exercice ne doit pas tourner en parallèle.
 */
const envFile = loadScriptEnv();
if (process.env.APP_ENV === "production") {
  throw new Error("Exercice de restauration interdit avec APP_ENV=production.");
}

const outDir = resolve("backups");
const started = Date.now();

console.log(`Exercice de sauvegarde/restauration (env ${envFile}).`);

const backup = spawnSync(
  "npm",
  ["run", "backup", "--", "--label", "restore-drill", "--out-dir", outDir],
  { encoding: "utf8", shell: true },
);
if (backup.status !== 0) {
  console.error(backup.stdout ?? "");
  console.error(backup.stderr ?? "");
  throw new Error("La sauvegarde de l'exercice a échoué.");
}
console.log(backup.stdout ?? "");

const targetLine = (backup.stdout ?? "")
  .split(/\r?\n/)
  .find((line) => line.includes("Fichier cible :"));
const dumpPath = targetLine?.split("Fichier cible :")[1]?.trim();
if (!dumpPath || !existsSync(dumpPath)) {
  throw new Error("Impossible d'identifier le fichier de sauvegarde produit.");
}

const restore = spawnSync(
  "npm",
  [
    "run",
    "restore",
    "--",
    "--file",
    dumpPath,
    "--target",
    "TEST_DATABASE_URL",
    "--confirm",
    "--out-dir",
    outDir,
  ],
  { encoding: "utf8", shell: true },
);
if (restore.status !== 0) {
  console.error(restore.stdout ?? "");
  console.error(restore.stderr ?? "");
  throw new Error("La restauration de l'exercice a échoué.");
}
console.log(restore.stdout ?? "");

if (!process.argv.includes("--keep")) {
  rmSync(dumpPath, { force: true });
  rmSync(`${dumpPath}.json`, { force: true });
}

const seconds = ((Date.now() - started) / 1000).toFixed(1);
console.log(`Exercice réussi en ${seconds} s : sauvegarde et restauration vérifiées.`);

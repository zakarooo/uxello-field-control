import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { loadEnvFile } from "node:process";
import { createDatabase } from "../src/db/client";
import { attachments, reportVersions } from "../src/db/schema";
import { headObjectAtKey, putObjectAtKey } from "../src/server/storage/s3";

loadEnvFile(".env.local");

const apply = process.argv.includes("--apply");
const checkRemote = process.argv.includes("--check-remote");
const connectionString = process.env.DATABASE_URL ?? process.env.MIGRATION_DATABASE_URL;

if (apply && checkRemote) {
  console.error("--apply et --check-remote sont incompatibles.");
  process.exit(1);
}

if (!connectionString) {
  console.error("DATABASE_URL ou MIGRATION_DATABASE_URL est requis.");
  process.exit(1);
}

const { pool, db } = createDatabase(connectionString);
const storageRoot = path.resolve(process.cwd(), "var", "storage");

type MigrationObject = {
  source: "attachment" | "report_version";
  storageKey: string;
  mimeType: string;
  expectedSize: number | null;
  expectedSha256: string;
};

function sha256(buffer: Buffer): string {
  return createHash("sha256").update(buffer).digest("hex");
}

function localPath(storageKey: string): string {
  const target = path.resolve(storageRoot, storageKey);
  if (!target.startsWith(`${storageRoot}${path.sep}`)) {
    throw new Error("Clé de stockage hors du dossier local.");
  }
  return target;
}

try {
  const [attachmentRows, reportVersionRows] = await Promise.all([
    db
      .select({
        storageKey: attachments.storageKey,
        mimeType: attachments.mimeType,
        sizeBytes: attachments.sizeBytes,
        sha256: attachments.sha256,
      })
      .from(attachments),
    db
      .select({
        storageKey: reportVersions.storageKey,
        sha256: reportVersions.sha256,
      })
      .from(reportVersions),
  ]);

  const objects: MigrationObject[] = [
    ...attachmentRows.map((row) => ({
      source: "attachment" as const,
      storageKey: row.storageKey,
      mimeType: row.mimeType,
      expectedSize: row.sizeBytes,
      expectedSha256: row.sha256,
    })),
    ...reportVersionRows.map((row) => ({
      source: "report_version" as const,
      storageKey: row.storageKey,
      mimeType: "application/pdf",
      expectedSize: null,
      expectedSha256: row.sha256,
    })),
  ];

  console.log(`Objets à vérifier : ${objects.length}`);
  console.log(
    `Mode : ${
      apply
        ? "APPLY (copie vers S3)"
        : checkRemote
          ? "CHECK-REMOTE (lecture seule du bucket)"
          : "DRY-RUN (aucune écriture)"
    }`,
  );

  let failures = 0;
  for (const object of objects) {
    try {
      const buffer = await readFile(localPath(object.storageKey));
      const digest = sha256(buffer);
      if (object.expectedSize !== null && buffer.length !== object.expectedSize) {
        throw new Error(`Taille locale incohérente (${buffer.length} ≠ ${object.expectedSize}).`);
      }
      if (digest !== object.expectedSha256) {
        throw new Error("Empreinte SHA-256 locale incohérente.");
      }

      if (apply) {
        const written = await putObjectAtKey({
          storageKey: object.storageKey,
          buffer,
          mimeType: object.mimeType,
          expectedSha256: object.expectedSha256,
        });
        const remote = await headObjectAtKey(object.storageKey);
        if (remote.sizeBytes !== written.sizeBytes || remote.sha256 !== written.sha256) {
          throw new Error("Vérification distante incohérente après copie.");
        }
        console.log(`[COPIÉ] ${object.source} ${object.storageKey}`);
      } else if (checkRemote) {
        const remote = await headObjectAtKey(object.storageKey);
        if (remote.sizeBytes !== buffer.length || remote.sha256 !== digest) {
          throw new Error(
            `Objet distant absent ou incohérent (taille ${remote.sizeBytes ?? "inconnue"}, empreinte ${
              remote.sha256 ? "présente" : "absente"
            }).`,
          );
        }
        console.log(`[DISTANT OK] ${object.source} ${object.storageKey}`);
      } else {
        console.log(`[OK] ${object.source} ${object.storageKey}`);
      }
    } catch (error) {
      failures += 1;
      console.error(
        `[ÉCHEC] ${object.source} ${object.storageKey} : ${
          error instanceof Error ? error.message : "erreur inconnue"
        }`,
      );
    }
  }

  console.log(`Résumé : ${objects.length - failures} OK, ${failures} échec(s).`);
  if (failures > 0) process.exitCode = 1;
  if (apply && failures === 0) {
    console.log("Copie terminée. Les fichiers locaux n'ont pas été supprimés.");
  }
  if (checkRemote && failures === 0) {
    console.log("Vérification distante terminée. Aucun objet n'a été écrit.");
  }
} finally {
  await pool.end();
}

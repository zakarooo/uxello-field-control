import { mkdir, readFile, unlink, writeFile } from "node:fs/promises";
import path from "node:path";
import { allowedMimeTypes, MAX_DOCUMENT_BYTES } from "@/lib/validation";
import {
  assertStorageKey,
  buildStorageKey,
  extensionByMime,
  hasSignature,
  sanitizeFileName,
  sha256,
  type StoredDocument,
} from "./core";

export { sanitizeFileName, type StoredDocument } from "./core";

function storageRoot(): string {
  return path.resolve(process.cwd(), "var", "storage");
}

export async function storeDocument(file: File, organizationId: string): Promise<StoredDocument> {
  if (!(file instanceof File) || file.size === 0) {
    throw new Error("Aucun fichier valide fourni.");
  }
  if (file.size > MAX_DOCUMENT_BYTES) {
    throw new Error("Le fichier dépasse la limite de 10 Mo.");
  }
  if (!allowedMimeTypes.includes(file.type as (typeof allowedMimeTypes)[number])) {
    throw new Error("Type de fichier non autorisé. Formats acceptés : PDF, JPEG, PNG, WebP, TXT.");
  }

  const buffer = Buffer.from(await file.arrayBuffer());
  if (!hasSignature(buffer, file.type)) {
    throw new Error("Le contenu du fichier ne correspond pas au type déclaré.");
  }

  return storeBuffer({
    buffer,
    organizationId,
    mimeType: file.type,
    fileName: file.name,
    extension: extensionByMime[file.type] ?? "bin",
  });
}

export async function storeBuffer({
  buffer,
  organizationId,
  mimeType,
  fileName,
  extension,
}: {
  buffer: Buffer;
  organizationId: string;
  mimeType: string;
  fileName: string;
  extension: string;
}): Promise<StoredDocument> {
  if (buffer.length === 0) throw new Error("Aucun contenu valide fourni.");
  if (buffer.length > MAX_DOCUMENT_BYTES) {
    throw new Error("Le fichier dépasse la limite de 10 Mo.");
  }
  if (!hasSignature(buffer, mimeType)) {
    throw new Error("Le contenu du fichier ne correspond pas au type déclaré.");
  }

  const storageKey = buildStorageKey(organizationId, extension);
  const target = path.join(storageRoot(), storageKey);
  await mkdir(path.dirname(target), { recursive: true });
  await writeFile(target, buffer, { mode: 0o600 });

  return {
    storageKey,
    fileName: sanitizeFileName(fileName),
    mimeType,
    sizeBytes: buffer.length,
    sha256: sha256(buffer),
  };
}

export async function readDocument(storageKey: string): Promise<Buffer> {
  assertStorageKey(storageKey);
  const root = storageRoot();
  const target = path.resolve(root, storageKey);
  if (!target.startsWith(`${root}${path.sep}`)) {
    throw new Error("Chemin de stockage invalide.");
  }
  return readFile(target);
}

export async function deleteDocument(storageKey: string): Promise<void> {
  assertStorageKey(storageKey);
  const root = storageRoot();
  const target = path.resolve(root, storageKey);
  if (!target.startsWith(`${root}${path.sep}`)) {
    throw new Error("Chemin de stockage invalide.");
  }
  await unlink(target).catch(() => undefined);
}

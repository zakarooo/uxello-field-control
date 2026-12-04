import { createHash, randomUUID } from "node:crypto";
import { mkdir, readFile, unlink, writeFile } from "node:fs/promises";
import path from "node:path";
import { allowedMimeTypes, MAX_DOCUMENT_BYTES } from "@/lib/validation";

const extensionByMime: Record<string, string> = {
  "application/pdf": "pdf",
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "text/plain": "txt",
};

function storageRoot(): string {
  return path.resolve(process.cwd(), "var", "storage");
}

function assertStorageKey(storageKey: string): void {
  if (!storageKey || storageKey.includes("..") || path.isAbsolute(storageKey)) {
    throw new Error("Clé de stockage invalide.");
  }
}

export function sanitizeFileName(fileName: string): string {
  const base = path.basename(fileName).replace(/[^\p{L}\p{N}._ -]/gu, "_");
  return base.slice(0, 160) || "document";
}

function hasSignature(buffer: Buffer, mimeType: string): boolean {
  if (mimeType === "application/pdf") return buffer.subarray(0, 5).toString("ascii") === "%PDF-";
  if (mimeType === "image/png") {
    return buffer.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));
  }
  if (mimeType === "image/jpeg") {
    return buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
  }
  if (mimeType === "image/webp") {
    return (
      buffer.subarray(0, 4).toString("ascii") === "RIFF" &&
      buffer.subarray(8, 12).toString("ascii") === "WEBP"
    );
  }
  if (mimeType === "text/plain") {
    return !buffer.includes(0x00);
  }
  return false;
}

export type StoredDocument = {
  storageKey: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  sha256: string;
};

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

  const safeExtension = extension.replace(/[^a-z0-9]/gi, "").slice(0, 8) || "bin";
  const storageKey = `${organizationId}/${randomUUID()}.${safeExtension}`;
  const target = path.join(storageRoot(), storageKey);
  await mkdir(path.dirname(target), { recursive: true });
  await writeFile(target, buffer, { mode: 0o600 });

  return {
    storageKey,
    fileName: sanitizeFileName(fileName),
    mimeType,
    sizeBytes: buffer.length,
    sha256: createHash("sha256").update(buffer).digest("hex"),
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

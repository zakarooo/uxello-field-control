import { createHash, randomUUID } from "node:crypto";
import path from "node:path";

export const extensionByMime: Record<string, string> = {
  "application/pdf": "pdf",
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "text/plain": "txt",
};

export type StoredDocument = {
  storageKey: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  sha256: string;
};

export function sanitizeFileName(fileName: string): string {
  const base = path.basename(fileName).replace(/[^\p{L}\p{N}._ -]/gu, "_");
  return base.slice(0, 160) || "document";
}

export function assertStorageKey(storageKey: string): void {
  if (!storageKey || storageKey.includes("..") || path.isAbsolute(storageKey)) {
    throw new Error("Clé de stockage invalide.");
  }
}

export function hasSignature(buffer: Buffer, mimeType: string): boolean {
  if (mimeType === "application/pdf") {
    return buffer.subarray(0, 5).toString("ascii") === "%PDF-";
  }
  if (mimeType === "image/png") {
    return buffer
      .subarray(0, 8)
      .equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));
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

export function buildStorageKey(organizationId: string, extension: string): string {
  const safeExtension = extension.replace(/[^a-z0-9]/gi, "").slice(0, 8) || "bin";
  return `${organizationId}/${randomUUID()}.${safeExtension}`;
}

export function sha256(buffer: Buffer): string {
  return createHash("sha256").update(buffer).digest("hex");
}

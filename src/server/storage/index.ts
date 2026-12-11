import type { StoredDocument } from "./core";

export type StorageDriver = "local" | "s3";

export function getStorageDriver(): StorageDriver {
  const value = process.env.STORAGE_DRIVER?.trim() || "local";
  if (value !== "local" && value !== "s3") {
    throw new Error(`STORAGE_DRIVER invalide : ${value}. Valeurs acceptées : local, s3.`);
  }
  if (value === "local" && process.env.VERCEL === "1") {
    throw new Error(
      "Le stockage local n'est pas persistant sur Vercel : configurez STORAGE_DRIVER=s3.",
    );
  }
  return value;
}

async function adapter() {
  return getStorageDriver() === "s3" ? import("./s3") : import("./local");
}

export async function storeDocument(
  file: File,
  organizationId: string,
): Promise<StoredDocument> {
  return (await adapter()).storeDocument(file, organizationId);
}

export async function storeBuffer(input: {
  buffer: Buffer;
  organizationId: string;
  mimeType: string;
  fileName: string;
  extension: string;
}): Promise<StoredDocument> {
  return (await adapter()).storeBuffer(input);
}

export async function readDocument(storageKey: string): Promise<Buffer> {
  return (await adapter()).readDocument(storageKey);
}

export async function deleteDocument(storageKey: string): Promise<void> {
  return (await adapter()).deleteDocument(storageKey);
}

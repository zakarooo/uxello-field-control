import {
  DeleteObjectCommand,
  GetObjectCommand,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";
import { allowedMimeTypes, MAX_DOCUMENT_BYTES } from "@/lib/validation";
import {
  buildStorageKey,
  extensionByMime,
  hasSignature,
  sanitizeFileName,
  sha256,
  type StoredDocument,
} from "./core";

let cachedClient: S3Client | null = null;

function requireEnv(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`Configuration de stockage manquante : ${name}.`);
  return value;
}

function getClient(): S3Client {
  if (cachedClient) return cachedClient;
  cachedClient = new S3Client({
    region: process.env.S3_REGION ?? "auto",
    endpoint: process.env.S3_ENDPOINT || undefined,
    forcePathStyle: process.env.S3_FORCE_PATH_STYLE === "true",
    credentials: {
      accessKeyId: requireEnv("S3_ACCESS_KEY_ID"),
      secretAccessKey: requireEnv("S3_SECRET_ACCESS_KEY"),
    },
  });
  return cachedClient;
}

function getBucket(): string {
  return requireEnv("S3_BUCKET");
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
  const sha = sha256(buffer);
  try {
    await getClient().send(
      new PutObjectCommand({
        Bucket: getBucket(),
        Key: storageKey,
        Body: buffer,
        ContentType: mimeType,
        Metadata: { sha256: sha },
      }),
    );
  } catch {
    throw new Error("Le stockage objet n'a pas pu enregistrer le fichier.");
  }

  return {
    storageKey,
    fileName: sanitizeFileName(fileName),
    mimeType,
    sizeBytes: buffer.length,
    sha256: sha,
  };
}

export async function readDocument(storageKey: string): Promise<Buffer> {
  try {
    const response = await getClient().send(
      new GetObjectCommand({ Bucket: getBucket(), Key: storageKey }),
    );
    if (!response.Body) throw new Error("Corps vide");
    return Buffer.from(await response.Body.transformToByteArray());
  } catch {
    throw new Error("Le document n'est pas disponible dans le stockage objet.");
  }
}

export async function deleteDocument(storageKey: string): Promise<void> {
  try {
    await getClient().send(
      new DeleteObjectCommand({ Bucket: getBucket(), Key: storageKey }),
    );
  } catch {
    // Suppression idempotente : un objet déjà absent ne bloque pas le flux.
  }
}

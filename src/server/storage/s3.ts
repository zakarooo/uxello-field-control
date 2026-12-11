import {
  DeleteObjectCommand,
  GetObjectCommand,
  HeadObjectCommand,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";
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

let cachedClient: S3Client | null = null;

function requireEnv(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`Configuration de stockage manquante : ${name}.`);
  return value;
}

function getClient(): S3Client {
  if (cachedClient) return cachedClient;
  const endpoint =
    process.env.S3_ENDPOINT || process.env.AWS_ENDPOINT_URL_S3 || undefined;
  cachedClient = new S3Client({
    region:
      process.env.S3_REGION ||
      process.env.AWS_REGION ||
      "us-east-2",
    endpoint,
    forcePathStyle:
      process.env.S3_FORCE_PATH_STYLE === "true" ||
      (process.env.S3_FORCE_PATH_STYLE !== "false" && Boolean(endpoint)),
    credentials: {
      accessKeyId:
        process.env.S3_ACCESS_KEY_ID || requireEnv("AWS_ACCESS_KEY_ID"),
      secretAccessKey:
        process.env.S3_SECRET_ACCESS_KEY || requireEnv("AWS_SECRET_ACCESS_KEY"),
    },
  });
  return cachedClient;
}

function getBucket(): string {
  return process.env.S3_BUCKET || requireEnv("NEON_BUCKET");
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
  const client = getClient();
  const bucket = getBucket();
  try {
    await client.send(
      new PutObjectCommand({
        Bucket: bucket,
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
  const client = getClient();
  const bucket = getBucket();
  try {
    const response = await client.send(
      new GetObjectCommand({ Bucket: bucket, Key: storageKey }),
    );
    if (!response.Body) throw new Error("Corps vide");
    return Buffer.from(await response.Body.transformToByteArray());
  } catch {
    throw new Error("Le document n'est pas disponible dans le stockage objet.");
  }
}

export async function deleteDocument(storageKey: string): Promise<void> {
  const client = getClient();
  const bucket = getBucket();
  try {
    await client.send(new DeleteObjectCommand({ Bucket: bucket, Key: storageKey }));
  } catch {
    // Suppression idempotente : un objet déjà absent ne bloque pas le flux.
  }
}

/**
 * Écrit un objet à une clé existante, pour la migration local → objet.
 * Contrairement à storeBuffer, la clé n'est pas régénérée.
 */
export async function putObjectAtKey({
  storageKey,
  buffer,
  mimeType,
  expectedSha256,
}: {
  storageKey: string;
  buffer: Buffer;
  mimeType: string;
  expectedSha256?: string;
}): Promise<{ sizeBytes: number; sha256: string }> {
  assertStorageKey(storageKey);
  if (buffer.length === 0) throw new Error("Objet vide.");
  if (buffer.length > MAX_DOCUMENT_BYTES) throw new Error("Objet supérieur à 10 Mo.");
  if (!hasSignature(buffer, mimeType)) {
    throw new Error("Le contenu ne correspond pas au type déclaré.");
  }

  const digest = sha256(buffer);
  if (expectedSha256 && digest !== expectedSha256) {
    throw new Error("Empreinte SHA-256 locale incohérente.");
  }

  await getClient().send(
    new PutObjectCommand({
      Bucket: getBucket(),
      Key: storageKey,
      Body: buffer,
      ContentType: mimeType,
      Metadata: { sha256: digest },
    }),
  );

  return { sizeBytes: buffer.length, sha256: digest };
}

export async function headObjectAtKey(
  storageKey: string,
): Promise<{ sizeBytes: number | null; sha256: string | null }> {
  assertStorageKey(storageKey);
  const response = await getClient().send(
    new HeadObjectCommand({ Bucket: getBucket(), Key: storageKey }),
  );
  return {
    sizeBytes: response.ContentLength ?? null,
    sha256: response.Metadata?.sha256 ?? null,
  };
}

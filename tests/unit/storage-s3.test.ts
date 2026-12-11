import { createHash } from "node:crypto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const s3Mock = vi.hoisted(() => ({
  send: vi.fn(),
  clientOptions: [] as unknown[],
}));

vi.mock("@aws-sdk/client-s3", () => {
  class MockCommand {
    input: unknown;
    constructor(input: unknown) {
      this.input = input;
    }
  }
  class S3Client {
    constructor(options: unknown) {
      s3Mock.clientOptions.push(options);
    }
    send(command: unknown) {
      return s3Mock.send(command);
    }
  }
  return {
    S3Client,
    PutObjectCommand: class PutObjectCommand extends MockCommand {},
    GetObjectCommand: class GetObjectCommand extends MockCommand {},
    DeleteObjectCommand: class DeleteObjectCommand extends MockCommand {},
    HeadObjectCommand: class HeadObjectCommand extends MockCommand {},
  };
});

function stubBaseEnv(overrides: Record<string, string> = {}) {
  const values: Record<string, string> = {
    S3_BUCKET: "uxello-documents",
    S3_REGION: "us-east-2",
    S3_ACCESS_KEY_ID: "test-access-key",
    S3_SECRET_ACCESS_KEY: "test-secret-key",
    S3_ENDPOINT: "https://example.neon.tech",
    S3_FORCE_PATH_STYLE: "",
    AWS_REGION: "",
    AWS_ENDPOINT_URL_S3: "",
    AWS_ACCESS_KEY_ID: "",
    AWS_SECRET_ACCESS_KEY: "",
    NEON_BUCKET: "",
    ...overrides,
  };
  for (const [key, value] of Object.entries(values)) vi.stubEnv(key, value);
}

async function loadS3() {
  vi.resetModules();
  return import("@/server/storage/s3");
}

const pdf = (label: string) => Buffer.from(`%PDF-1.4\n${label}\n%%EOF`);

beforeEach(() => {
  vi.clearAllMocks();
  s3Mock.clientOptions.length = 0;
  stubBaseEnv();
});

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("driver de stockage S3-compatible", () => {
  it("écrit un fichier avec la clé générée et l'empreinte SHA-256", async () => {
    s3Mock.send.mockResolvedValue({});
    const { storeBuffer } = await loadS3();

    const stored = await storeBuffer({
      buffer: pdf("adaptateur S3"),
      organizationId: "org-s3",
      mimeType: "application/pdf",
      fileName: "rapport.pdf",
      extension: "pdf",
    });

    expect(stored.storageKey).toMatch(/^org-s3\/[0-9a-f-]+\.pdf$/);
    expect(stored.sha256).toHaveLength(64);
    const command = s3Mock.send.mock.calls[0][0] as {
      constructor: { name: string };
      input: Record<string, unknown>;
    };
    expect(command.constructor.name).toBe("PutObjectCommand");
    expect(command.input).toMatchObject({
      Bucket: "uxello-documents",
      Key: stored.storageKey,
      ContentType: "application/pdf",
      Metadata: { sha256: stored.sha256 },
    });
  });

  it("relit un fichier depuis le bucket", async () => {
    s3Mock.send.mockResolvedValue({
      Body: { transformToByteArray: async () => new Uint8Array(Buffer.from("contenu S3")) },
    });
    const { readDocument } = await loadS3();

    const content = await readDocument("org-s3/objet.pdf");
    expect(content.toString("utf8")).toBe("contenu S3");
  });

  it("rend la suppression idempotente", async () => {
    s3Mock.send.mockRejectedValue(new Error("objet absent"));
    const { deleteDocument } = await loadS3();

    await expect(deleteDocument("org-s3/absent.pdf")).resolves.toBeUndefined();
  });

  it("refuse un fichier dont le contenu ne correspond pas au type", async () => {
    s3Mock.send.mockResolvedValue({});
    const { storeBuffer } = await loadS3();

    await expect(
      storeBuffer({
        buffer: Buffer.from("pas un pdf"),
        organizationId: "org-s3",
        mimeType: "application/pdf",
        fileName: "faux.pdf",
        extension: "pdf",
      }),
    ).rejects.toThrow(/ne correspond pas/);
    expect(s3Mock.send).not.toHaveBeenCalled();
  });

  it("traduit un échec d'écriture en erreur métier", async () => {
    s3Mock.send.mockRejectedValue(new Error("réseau indisponible"));
    const { storeBuffer } = await loadS3();

    await expect(
      storeBuffer({
        buffer: pdf("échec"),
        organizationId: "org-s3",
        mimeType: "application/pdf",
        fileName: "échec.pdf",
        extension: "pdf",
      }),
    ).rejects.toThrow(/stockage objet n'a pas pu enregistrer/);
  });

  it("copie un objet à la même clé avec vérification SHA-256", async () => {
    s3Mock.send.mockResolvedValue({});
    const { putObjectAtKey } = await loadS3();
    const buffer = pdf("migration");
    const digest = createHash("sha256").update(buffer).digest("hex");

    const result = await putObjectAtKey({
      storageKey: "org-123/objet-existant.pdf",
      buffer,
      mimeType: "application/pdf",
      expectedSha256: digest,
    });

    expect(result).toEqual({ sizeBytes: buffer.length, sha256: digest });
    const command = s3Mock.send.mock.calls[0][0] as {
      input: Record<string, unknown>;
    };
    expect(command.input).toMatchObject({
      Key: "org-123/objet-existant.pdf",
      Metadata: { sha256: digest },
    });
  });

  it("refuse une empreinte locale incohérente avant écriture", async () => {
    s3Mock.send.mockResolvedValue({});
    const { putObjectAtKey } = await loadS3();

    await expect(
      putObjectAtKey({
        storageKey: "org-123/objet-existant.pdf",
        buffer: pdf("migration"),
        mimeType: "application/pdf",
        expectedSha256: "0".repeat(64),
      }),
    ).rejects.toThrow(/SHA-256 locale incohérente/);
    expect(s3Mock.send).not.toHaveBeenCalled();
  });

  it("lit la taille et l'empreinte distantes", async () => {
    s3Mock.send.mockResolvedValue({
      ContentLength: 42,
      Metadata: { sha256: "a".repeat(64) },
    });
    const { headObjectAtKey } = await loadS3();

    await expect(headObjectAtKey("org-123/objet.pdf")).resolves.toEqual({
      sizeBytes: 42,
      sha256: "a".repeat(64),
    });
  });

  it("active le path-style pour un endpoint personnalisé", async () => {
    s3Mock.send.mockResolvedValue({});
    const { storeBuffer } = await loadS3();
    await storeBuffer({
      buffer: pdf("path-style"),
      organizationId: "org-s3",
      mimeType: "application/pdf",
      fileName: "path.pdf",
      extension: "pdf",
    });

    expect(s3Mock.clientOptions[0]).toMatchObject({
      region: "us-east-2",
      endpoint: "https://example.neon.tech",
      forcePathStyle: true,
    });
  });

  it("respecte la désactivation explicite du path-style", async () => {
    stubBaseEnv({ S3_FORCE_PATH_STYLE: "false" });
    s3Mock.send.mockResolvedValue({});
    const { storeBuffer } = await loadS3();
    await storeBuffer({
      buffer: pdf("virtual-host"),
      organizationId: "org-s3",
      mimeType: "application/pdf",
      fileName: "host.pdf",
      extension: "pdf",
    });

    expect(s3Mock.clientOptions[0]).toMatchObject({ forcePathStyle: false });
  });

  it("accepte les variables AWS injectées par Neon", async () => {
    stubBaseEnv({
      S3_ENDPOINT: "",
      S3_REGION: "",
      S3_ACCESS_KEY_ID: "",
      S3_SECRET_ACCESS_KEY: "",
      AWS_ENDPOINT_URL_S3: "https://branch.neon.tech",
      AWS_REGION: "us-east-2",
      AWS_ACCESS_KEY_ID: "neon-access",
      AWS_SECRET_ACCESS_KEY: "neon-secret",
    });
    s3Mock.send.mockResolvedValue({});
    const { storeBuffer } = await loadS3();
    await storeBuffer({
      buffer: pdf("neon"),
      organizationId: "org-s3",
      mimeType: "application/pdf",
      fileName: "neon.pdf",
      extension: "pdf",
    });

    expect(s3Mock.clientOptions[0]).toMatchObject({
      region: "us-east-2",
      endpoint: "https://branch.neon.tech",
      credentials: { accessKeyId: "neon-access", secretAccessKey: "neon-secret" },
    });
  });

  it("échoue explicitement si les identifiants manquent", async () => {
    stubBaseEnv({
      S3_ACCESS_KEY_ID: "",
      S3_SECRET_ACCESS_KEY: "",
      AWS_ACCESS_KEY_ID: "",
      AWS_SECRET_ACCESS_KEY: "",
    });
    const { storeBuffer } = await loadS3();

    await expect(
      storeBuffer({
        buffer: pdf("sans identifiants"),
        organizationId: "org-s3",
        mimeType: "application/pdf",
        fileName: "sans-cle.pdf",
        extension: "pdf",
      }),
    ).rejects.toThrow(/Configuration de stockage manquante/);
  });
});

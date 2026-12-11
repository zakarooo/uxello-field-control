import { randomUUID } from "node:crypto";
import { afterAll, describe, expect, it } from "vitest";
import { deleteDocument, readDocument, storeDocument } from "@/server/storage/local";
import {
  deleteDocument as deleteViaAdapter,
  readDocument as readViaAdapter,
  storeBuffer as storeBufferViaAdapter,
} from "@/server/storage";

const createdKeys: string[] = [];

afterAll(async () => {
  for (const key of createdKeys) await deleteDocument(key);
});

describe("stockage privé des documents", () => {
  it("stocke et relit un PDF valide avec empreinte SHA-256", async () => {
    const file = new File([Buffer.from("%PDF-1.4\nDocument fictif\n%%EOF")], "plan.pdf", {
      type: "application/pdf",
    });
    const stored = await storeDocument(file, `test-${randomUUID()}`);
    createdKeys.push(stored.storageKey);

    expect(stored.storageKey).toMatch(/\.pdf$/);
    expect(stored.fileName).toBe("plan.pdf");
    expect(stored.sha256).toHaveLength(64);

    const content = await readDocument(stored.storageKey);
    expect(content.toString("utf8")).toContain("Document fictif");
  });

  it("refuse un type MIME non autorisé", async () => {
    const file = new File([Buffer.from("#!/bin/sh\necho test")], "script.sh", {
      type: "application/x-sh",
    });
    await expect(storeDocument(file, `test-${randomUUID()}`)).rejects.toThrow(/non autorisé/);
  });

  it("refuse un contenu qui ne correspond pas au type déclaré", async () => {
    const file = new File([Buffer.from("pas un pdf")], "faux.pdf", {
      type: "application/pdf",
    });
    await expect(storeDocument(file, `test-${randomUUID()}`)).rejects.toThrow(/ne correspond pas/);
  });

  it("refuse un fichier supérieur à 10 Mo", async () => {
    const file = new File([Buffer.alloc(10 * 1024 * 1024 + 1)], "gros.pdf", {
      type: "application/pdf",
    });
    await expect(storeDocument(file, `test-${randomUUID()}`)).rejects.toThrow(/10 Mo/);
  });

  it("dispatche le stockage local via l'abstraction de stockage", async () => {
    const stored = await storeBufferViaAdapter({
      buffer: Buffer.from("%PDF-1.4\nDocument adaptateur\n%%EOF"),
      organizationId: `test-${randomUUID()}`,
      mimeType: "application/pdf",
      fileName: "adaptateur.pdf",
      extension: "pdf",
    });
    createdKeys.push(stored.storageKey);
    const content = await readViaAdapter(stored.storageKey);
    expect(content.toString("utf8")).toContain("Document adaptateur");
    await deleteViaAdapter(stored.storageKey);
  });
});

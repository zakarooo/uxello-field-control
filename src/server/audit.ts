import { createHash } from "node:crypto";
import { headers } from "next/headers";
import { desc, eq, isNull, sql } from "drizzle-orm";
import { db } from "@/db";
import { auditLogs } from "@/db/schema";
import type { auditActionEnum } from "@/db/schema";

type AuditAction = (typeof auditActionEnum.enumValues)[number];

export type AuditInput = {
  organizationId?: string | null;
  actorId?: string | null;
  action: AuditAction;
  entityType: string;
  entityId?: string | null;
  before?: Record<string, unknown> | null;
  after?: Record<string, unknown> | null;
  ipAddress?: string | null;
  userAgent?: string | null;
};

function stableStringify(value: unknown): string {
  if (value === null || typeof value !== "object") return JSON.stringify(value);
  if (Array.isArray(value)) return `[${value.map(stableStringify).join(",")}]`;
  const record = value as Record<string, unknown>;
  const keys = Object.keys(record).sort();
  return `{${keys.map((key) => `${JSON.stringify(key)}:${stableStringify(record[key])}`).join(",")}}`;
}

function sha256(value: string): string {
  return createHash("sha256").update(value, "utf8").digest("hex");
}

/**
 * Écrit une entrée d'audit avec chaînage de hash.
 * Le verrou consultatif sérialise les écritures par organisation afin que
 * deux requêtes concurrentes ne puissent pas produire la même tête de chaîne.
 */
export async function writeAudit(input: AuditInput): Promise<void> {
  await db.transaction(async (tx) => {
    await writeAuditTx(tx, input);
  });
}

type AuditTx = Parameters<Parameters<typeof db.transaction>[0]>[0];

/**
 * Variante transactionnelle : permet d'écrire la mutation métier et son audit
 * dans la même transaction. À utiliser pour les décisions sensibles.
 */
export async function writeAuditTx(tx: AuditTx, input: AuditInput): Promise<void> {
  const occurredAt = new Date().toISOString();
  const organizationId = input.organizationId ?? null;
  const lockKey = organizationId ?? "global";
  await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${lockKey}))`);

  const previousRows = await tx
    .select({ hash: auditLogs.hash })
    .from(auditLogs)
    .where(
      organizationId
        ? eq(auditLogs.organizationId, organizationId)
        : isNull(auditLogs.organizationId),
    )
    .orderBy(desc(auditLogs.createdAt), desc(auditLogs.id))
    .limit(1);

  const prevHash = previousRows[0]?.hash ?? "GENESIS";
  const hash = sha256(
    stableStringify({
      prevHash,
      organizationId,
      actorId: input.actorId ?? null,
      action: input.action,
      entityType: input.entityType,
      entityId: input.entityId ?? null,
      before: input.before ?? null,
      after: input.after ?? null,
      occurredAt,
    }),
  );

  await tx.insert(auditLogs).values({
    organizationId,
    actorId: input.actorId ?? null,
    action: input.action,
    entityType: input.entityType,
    entityId: input.entityId ?? null,
    before: input.before ?? null,
    after: input.after ?? null,
    ipAddress: input.ipAddress ?? null,
    userAgent: input.userAgent ?? null,
    prevHash,
    hash,
    createdAt: new Date(occurredAt),
  });
}

export async function requestMeta(): Promise<{ ipAddress: string | null; userAgent: string | null }> {
  const requestHeaders = await headers();
  const forwarded = requestHeaders.get("x-forwarded-for");
  return {
    ipAddress:
      forwarded?.split(",")[0]?.trim() ??
      requestHeaders.get("x-real-ip") ??
      null,
    userAgent: requestHeaders.get("user-agent")?.slice(0, 500) ?? null,
  };
}

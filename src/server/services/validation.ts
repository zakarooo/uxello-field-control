import { and, desc, eq, sql } from "drizzle-orm";
import { db } from "@/db";
import {
  signatures,
  users,
  validationRules,
  validations,
  workOrders,
} from "@/db/schema";
import type { Actor } from "@/server/auth/actor";
import { getVisibleSiteIds } from "@/server/auth/scope";
import {
  getApplicableValidationRules,
  getValidationProgress,
  type ValidationRule,
} from "@/lib/validation-workflow";

export type ValidationRuleRow = {
  id: string;
  level: string;
  label: string;
  position: number;
  roleCode: string | null;
  criticalOnly: boolean;
  isActive: boolean;
};

export type ValidationRow = {
  id: string;
  level: string;
  label: string | null;
  position: number;
  validationCycle: number;
  decision: string;
  comment: string | null;
  decidedAt: Date | null;
  validatorId: string | null;
  validatorName: string | null;
  signature: {
    id: string;
    signerName: string;
    signerRole: string;
    signedAt: Date;
    evidenceHash: string;
    comment: string | null;
  } | null;
};

export type WorkOrderValidationState = {
  workOrderId: string;
  status: string;
  priority: string;
  isCritical: boolean;
  cycle: number;
  rules: ValidationRuleRow[];
  applicableRules: ValidationRule[];
  validations: ValidationRow[];
  progress: ReturnType<typeof getValidationProgress>;
  signaturesCount: number;
};

export async function getValidationRules(actor: Actor): Promise<ValidationRuleRow[]> {
  return db
    .select({
      id: validationRules.id,
      level: validationRules.level,
      label: validationRules.label,
      position: validationRules.position,
      roleCode: validationRules.roleCode,
      criticalOnly: validationRules.criticalOnly,
      isActive: validationRules.isActive,
    })
    .from(validationRules)
    .where(
      and(
        eq(validationRules.organizationId, actor.organizationId),
        eq(validationRules.isActive, true),
      ),
    )
    .orderBy(validationRules.position);
}

export async function getWorkOrderValidationState(
  actor: Actor,
  workOrderId: string,
): Promise<WorkOrderValidationState | null> {
  const workOrderRows = await db
    .select({
      id: workOrders.id,
      status: workOrders.status,
      priority: workOrders.priority,
      siteId: workOrders.siteId,
    })
    .from(workOrders)
    .where(
      and(eq(workOrders.id, workOrderId), eq(workOrders.organizationId, actor.organizationId)),
    )
    .limit(1);
  const workOrder = workOrderRows[0];
  if (!workOrder) return null;

  const scope = await getVisibleSiteIds(actor);
  if (!scope.all && !scope.ids.includes(workOrder.siteId)) return null;

  const [rules, cycleRows] = await Promise.all([
    getValidationRules(actor),
    db
      .select({ cycle: sql<number | null>`max(${validations.validationCycle})::int` })
      .from(validations)
      .where(eq(validations.workOrderId, workOrderId)),
  ]);

  const cycle = cycleRows[0]?.cycle ?? 1;
  const validationRows = await db
    .select({
      id: validations.id,
      level: validations.level,
      label: validations.label,
      position: validations.position,
      validationCycle: validations.validationCycle,
      decision: validations.decision,
      comment: validations.comment,
      decidedAt: validations.decidedAt,
      validatorId: validations.validatorId,
      validatorName: users.name,
      signatureId: signatures.id,
      signerName: signatures.signerName,
      signerRole: signatures.signerRole,
      signedAt: signatures.signedAt,
      evidenceHash: signatures.evidenceHash,
      signatureComment: signatures.comment,
    })
    .from(validations)
    .leftJoin(users, eq(validations.validatorId, users.id))
    .leftJoin(signatures, eq(signatures.validationId, validations.id))
    .where(
      and(
        eq(validations.workOrderId, workOrderId),
        eq(validations.validationCycle, cycle),
      ),
    )
    .orderBy(validations.position, validations.createdAt);

  const mapped: ValidationRow[] = validationRows.map((row) => ({
    id: row.id,
    level: row.level,
    label: row.label,
    position: row.position,
    validationCycle: row.validationCycle,
    decision: row.decision,
    comment: row.comment,
    decidedAt: row.decidedAt,
    validatorId: row.validatorId,
    validatorName: row.validatorName,
    signature: row.signatureId
      ? {
          id: row.signatureId,
          signerName: row.signerName ?? "Signataire",
          signerRole: row.signerRole ?? "—",
          signedAt: row.signedAt ?? new Date(),
          evidenceHash: row.evidenceHash ?? "",
          comment: row.signatureComment,
        }
      : null,
  }));

  const isCritical = workOrder.priority === "critical";
  const progress = getValidationProgress(
    rules,
    mapped.map((row) => ({ level: row.level, decision: row.decision })),
    isCritical,
  );

  return {
    workOrderId,
    status: workOrder.status,
    priority: workOrder.priority,
    isCritical,
    cycle,
    rules,
    applicableRules: getApplicableValidationRules(rules, isCritical),
    validations: mapped,
    progress,
    signaturesCount: mapped.filter((row) => row.signature).length,
  };
}

export async function ensureValidationCycle(
  organizationId: string,
  workOrderId: string,
  priority: string,
): Promise<{ cycle: number; created: number }> {
  const rules = await db
    .select({
      level: validationRules.level,
      label: validationRules.label,
      position: validationRules.position,
      criticalOnly: validationRules.criticalOnly,
      isActive: validationRules.isActive,
    })
    .from(validationRules)
    .where(
      and(
        eq(validationRules.organizationId, organizationId),
        eq(validationRules.isActive, true),
      ),
    )
    .orderBy(validationRules.position);

  const applicable = getApplicableValidationRules(
    rules.map((rule) => ({ ...rule })),
    priority === "critical",
  );
  if (applicable.length === 0) return { cycle: 1, created: 0 };

  const latestRows = await db
    .select({
      cycle: validations.validationCycle,
      decision: validations.decision,
      level: validations.level,
    })
    .from(validations)
    .where(eq(validations.workOrderId, workOrderId));

  const maxCycle = latestRows.reduce((max, row) => Math.max(max, row.cycle), 0);
  const currentCycle = maxCycle || 1;
  const currentRows = latestRows.filter((row) => row.cycle === currentCycle);
  const reusable =
    currentRows.length === applicable.length &&
    currentRows.every((row) => row.decision === "pending");

  if (reusable) {
    return { cycle: currentCycle, created: 0 };
  }

  const nextCycle = maxCycle + 1;
  const inserted = await db
    .insert(validations)
    .values(
      applicable.map((rule) => ({
        organizationId,
        workOrderId,
        level: rule.level,
        label: rule.label,
        position: rule.position,
        validationCycle: nextCycle,
        decision: "pending" as const,
        documentType: "work_order",
        documentId: workOrderId,
        documentVersion: nextCycle,
      })),
    )
    .onConflictDoNothing()
    .returning({ id: validations.id });

  return { cycle: nextCycle, created: inserted.length };
}

export async function getLatestValidationCycle(
  workOrderId: string,
): Promise<number> {
  const rows = await db
    .select({ cycle: validations.validationCycle })
    .from(validations)
    .where(eq(validations.workOrderId, workOrderId))
    .orderBy(desc(validations.validationCycle))
    .limit(1);
  return rows[0]?.cycle ?? 1;
}

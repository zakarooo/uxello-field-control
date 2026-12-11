"use server";

import { createHash } from "node:crypto";
import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/db";
import {
  signatures,
  validationRules,
  validations,
  workOrders,
} from "@/db/schema";
import { PERMISSIONS } from "@/lib/permissions";
import {
  canDecideValidationLevel,
  getValidationProgress,
} from "@/lib/validation-workflow";
import { can, requireActor, requirePermission } from "@/server/auth/actor";
import { getVisibleSiteIds } from "@/server/auth/scope";
import { requestMeta, writeAudit, writeAuditTx } from "@/server/audit";
import {
  getLatestValidationCycle,
  getWorkOrderValidationState,
} from "@/server/services/validation";
import { getWorkOrderClosureBlockers, closureSafetyMessages } from "@/server/services/execution";

function fail(path: string, message: string): never {
  const separator = path.includes("?") ? "&" : "?";
  redirect(`${path}${separator}error=${encodeURIComponent(message)}`);
}

function first(value: FormDataEntryValue | null): string {
  return typeof value === "string" ? value.trim() : "";
}

function evidenceHash(payload: Record<string, unknown>): string {
  const canonical = Object.keys(payload)
    .sort()
    .map((key) => `${key}=${JSON.stringify(payload[key])}`)
    .join("|");
  return createHash("sha256").update(canonical, "utf8").digest("hex");
}

export async function decideValidationAction(formData: FormData): Promise<void> {
  const actor = await requireActor();
  requirePermission(actor, PERMISSIONS.VALIDATION_PERFORM);

  const validationId = first(formData.get("validationId"));
  const decision = first(formData.get("decision"));
  const comment = first(formData.get("comment")).slice(0, 2000);
  if (decision !== "approved" && decision !== "rejected") {
    fail("/work-orders", "Décision de validation invalide.");
  }

  const rows = await db
    .select({
      validationId: validations.id,
      workOrderId: validations.workOrderId,
      level: validations.level,
      cycle: validations.validationCycle,
      decision: validations.decision,
      siteId: workOrders.siteId,
      status: workOrders.status,
    })
    .from(validations)
    .innerJoin(workOrders, eq(validations.workOrderId, workOrders.id))
    .where(
      and(
        eq(validations.id, validationId),
        eq(workOrders.organizationId, actor.organizationId),
      ),
    )
    .limit(1);

  const validation = rows[0];
  if (!validation) redirect("/forbidden");
  const workOrderId = validation.workOrderId;
  if (!workOrderId) redirect("/forbidden");

  const scope = await getVisibleSiteIds(actor);
  if (!scope.all && !scope.ids.includes(validation.siteId)) redirect("/forbidden");

  const path = `/work-orders/${workOrderId}`;
  if (validation.status !== "pending_validation") {
    fail(path, "L'intervention n'est pas en attente de validation.");
  }
  if (decision === "rejected" && comment.length < 5) {
    fail(path, "Un rejet doit être motivé (5 caractères minimum).");
  }

  const latestCycle = await getLatestValidationCycle(workOrderId);
  if (validation.cycle !== latestCycle) {
    fail(path, "Ce cycle de validation est obsolète. Rechargez l'intervention.");
  }

  const state = await getWorkOrderValidationState(actor, workOrderId);
  if (!state) redirect("/forbidden");

  const currentRecords = state.validations.map((row) => ({
    level: row.level,
    decision: row.decision,
  }));
  const allowed = canDecideValidationLevel(
    state.rules,
    currentRecords,
    validation.level,
    state.isCritical,
    actor.roleCodes,
  );
  if (!allowed.ok) fail(path, allowed.reason);

  const now = new Date();
  const meta = await requestMeta();
  const hash = evidenceHash({
    organizationId: actor.organizationId,
    workOrderId,
    validationId,
    validationCycle: validation.cycle,
    level: validation.level,
    decision,
    comment,
    signerId: actor.userId,
    signedAt: now.toISOString(),
  });

  try {
    await db.transaction(async (tx) => {
      const [updated] = await tx
        .update(validations)
        .set({
          decision,
          comment: comment || null,
          validatorId: actor.userId,
          decidedAt: now,
          updatedAt: now,
        })
        .where(and(eq(validations.id, validationId), eq(validations.decision, "pending")))
        .returning({ id: validations.id });

      if (!updated) {
        throw new Error("VALIDATION_ALREADY_DECIDED");
      }

      await tx.insert(signatures).values({
        validationId,
        signerId: actor.userId,
        signerName: actor.name,
        signerRole: actor.jobTitle ?? actor.roleCodes[0] ?? "Validateur",
        signedAt: now,
        documentType: "work_order",
        documentId: workOrderId,
        documentVersion: validation.cycle,
        decision,
        comment: comment || null,
        evidenceHash: hash,
        ipAddress: meta.ipAddress,
        userAgent: meta.userAgent,
      });

      const nextRecords = state.validations.map((row) => ({
        level: row.level,
        decision: row.level === validation.level ? decision : row.decision,
      }));
      const progress = getValidationProgress(state.rules, nextRecords, state.isCritical);

      if (decision === "rejected") {
        await tx
          .update(workOrders)
          .set({ status: "in_progress", validatedAt: null, updatedAt: now })
          .where(eq(workOrders.id, workOrderId));
      } else if (progress.allApproved) {
        await tx
          .update(workOrders)
          .set({ status: "validated", validatedAt: now, updatedAt: now })
          .where(eq(workOrders.id, workOrderId));
      }

      await writeAuditTx(tx, {
        organizationId: actor.organizationId,
        actorId: actor.userId,
        action: "validate",
        entityType: "validation",
        entityId: validationId,
        before: { decision: validation.decision, workOrderStatus: validation.status },
        after: {
          decision,
          comment: comment || null,
          workOrderStatus: decision === "rejected" ? "in_progress" : progress.allApproved ? "validated" : validation.status,
          validationCycle: validation.cycle,
          evidenceHash: hash,
        },
        ...meta,
      });
    });
  } catch (error) {
    if (error instanceof Error && error.message === "VALIDATION_ALREADY_DECIDED") {
      fail(path, "Cette validation a déjà été décidée. Rechargez l'intervention.");
    }
    fail(path, "La décision n'a pas pu être enregistrée. Réessayez.");
  }

  revalidatePath(path);
  revalidatePath("/dashboard");
  revalidatePath("/stats");
  redirect(`${path}?validation=${decision}`);
}

export async function closeWorkOrderAction(formData: FormData): Promise<void> {
  const actor = await requireActor();
  if (
    !can(actor, PERMISSIONS.WORK_ORDER_MANAGE) &&
    !can(actor, PERMISSIONS.VALIDATION_PERFORM)
  ) {
    redirect("/forbidden");
  }

  const workOrderId = first(formData.get("workOrderId"));
  const rows = await db
    .select({
      id: workOrders.id,
      status: workOrders.status,
      siteId: workOrders.siteId,
    })
    .from(workOrders)
    .where(
      and(eq(workOrders.id, workOrderId), eq(workOrders.organizationId, actor.organizationId)),
    )
    .limit(1);
  const workOrder = rows[0];
  if (!workOrder) redirect("/forbidden");
  const scope = await getVisibleSiteIds(actor);
  if (!scope.all && !scope.ids.includes(workOrder.siteId)) redirect("/forbidden");

  const path = `/work-orders/${workOrderId}`;
  if (workOrder.status !== "validated") {
    fail(path, "L'intervention doit être validée avant sa clôture.");
  }

  const state = await getWorkOrderValidationState(actor, workOrderId);
  if (!state || !state.progress.allApproved) {
    fail(path, "Tous les niveaux de validation requis ne sont pas approuvés.");
  }

  const blockers = await getWorkOrderClosureBlockers(actor.organizationId, workOrderId);
  const blockerMessages = closureSafetyMessages(blockers);
  if (blockerMessages.length > 0) {
    fail(path, blockerMessages.join(" · "));
  }

  const now = new Date();
  const meta = await requestMeta();
  await db.transaction(async (tx) => {
    await tx
      .update(workOrders)
      .set({ status: "closed", closedAt: now, updatedAt: now })
      .where(eq(workOrders.id, workOrderId));

    await writeAuditTx(tx, {
      organizationId: actor.organizationId,
      actorId: actor.userId,
      action: "update",
      entityType: "work_order",
      entityId: workOrderId,
      before: { status: "validated" },
      after: { status: "closed", closedAt: now.toISOString() },
      ...meta,
    });
  });

  revalidatePath(path);
  revalidatePath("/dashboard");
  revalidatePath("/stats");
  redirect(`${path}?closed=1`);
}

export async function deactivateValidationRuleAction(formData: FormData): Promise<void> {
  const actor = await requireActor();
  requirePermission(actor, PERMISSIONS.VALIDATION_PERFORM);
  const ruleId = first(formData.get("ruleId"));
  const rows = await db
    .select({ id: validationRules.id })
    .from(validationRules)
    .where(
      and(
        eq(validationRules.id, ruleId),
        eq(validationRules.organizationId, actor.organizationId),
      ),
    )
    .limit(1);
  if (!rows[0]) redirect("/forbidden");

  await db
    .update(validationRules)
    .set({ isActive: false, updatedAt: new Date() })
    .where(eq(validationRules.id, ruleId));
  await writeAudit({
    organizationId: actor.organizationId,
    actorId: actor.userId,
    action: "update",
    entityType: "validation_rule",
    entityId: ruleId,
    after: { isActive: false },
  });
  revalidatePath("/validations");
  redirect("/validations");
}

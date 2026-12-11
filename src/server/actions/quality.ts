"use server";

import { and, eq, inArray } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/db";
import {
  anomalies,
  anomalyAttachments,
  anomalySeverityRules,
  attachments,
  authorizations,
  checklistItems,
  checklistResponses,
  checklists,
  correctiveActionAttachments,
  correctiveActions,
  equipment,
  equipmentCategories,
  memberships,
  stopPoints,
  workOrders,
} from "@/db/schema";
import { PERMISSIONS } from "@/lib/permissions";
import {
  anomalyFormSchema,
  anomalyResolutionFormSchema,
  anomalySeverityRuleFormSchema,
  authorizationFormSchema,
  correctiveActionFormSchema,
  formObject,
  stopPointFormSchema,
} from "@/lib/validation";
import { can, requireActor, requirePermission } from "@/server/auth/actor";
import { getVisibleSiteIds } from "@/server/auth/scope";
import { writeAudit, writeAuditTx } from "@/server/audit";
import { storeDocument } from "@/server/storage/local";

function fail(path: string, message: string): never {
  const separator = path.includes("?") ? "&" : "?";
  redirect(`${path}${separator}error=${encodeURIComponent(message)}`);
}

function firstError(error: { issues: Array<{ message: string }> }): string {
  return error.issues[0]?.message ?? "Données invalides.";
}

async function audit(
  actor: Awaited<ReturnType<typeof requireActor>>,
  action: "create" | "update" | "validate" | "authorize",
  entityType: string,
  entityId: string,
  after: Record<string, unknown>,
) {
  await writeAudit({
    organizationId: actor.organizationId,
    actorId: actor.userId,
    action,
    entityType,
    entityId,
    after,
  }).catch((error) => console.error("Audit qualité échoué", error));
}

async function loadAnomaly(
  actor: Awaited<ReturnType<typeof requireActor>>,
  anomalyId: string,
) {
  const rows = await db
    .select({
      id: anomalies.id,
      status: anomalies.status,
      severity: anomalies.severity,
      equipmentId: anomalies.equipmentId,
      workOrderId: anomalies.workOrderId,
      resolutionEvidence: anomalies.resolutionEvidence,
      detectedBy: anomalies.detectedBy,
      responsibleId: anomalies.responsibleId,
      resolutionValidatedBy: anomalies.resolutionValidatedBy,
      siteId: equipment.siteId,
    })
    .from(anomalies)
    .innerJoin(equipment, eq(anomalies.equipmentId, equipment.id))
    .where(
      and(eq(anomalies.id, anomalyId), eq(anomalies.organizationId, actor.organizationId)),
    )
    .limit(1);
  const anomaly = rows[0];
  if (!anomaly) return null;
  const scope = await getVisibleSiteIds(actor);
  if (!scope.all && !scope.ids.includes(anomaly.siteId)) return null;
  return anomaly;
}

async function loadWorkOrder(
  actor: Awaited<ReturnType<typeof requireActor>>,
  workOrderId: string,
) {
  const rows = await db
    .select({
      id: workOrders.id,
      siteId: workOrders.siteId,
      status: workOrders.status,
      reference: workOrders.reference,
    })
    .from(workOrders)
    .where(
      and(eq(workOrders.id, workOrderId), eq(workOrders.organizationId, actor.organizationId)),
    )
    .limit(1);
  const workOrder = rows[0];
  if (!workOrder) return null;
  const scope = await getVisibleSiteIds(actor);
  if (!scope.all && !scope.ids.includes(workOrder.siteId)) return null;
  return workOrder;
}

function canManageAnomaly(actor: Awaited<ReturnType<typeof requireActor>>) {
  return (
    can(actor, PERMISSIONS.ANOMALY_MANAGE) ||
    can(actor, PERMISSIONS.WORK_ORDER_MANAGE)
  );
}

/* -------------------------------------------------------------------------- */
/* Anomalies                                                                  */
/* -------------------------------------------------------------------------- */

export async function createAnomalyAction(formData: FormData): Promise<void> {
  const actor = await requireActor();
  if (
    !can(actor, PERMISSIONS.ANOMALY_CREATE) &&
    !can(actor, PERMISSIONS.ANOMALY_MANAGE)
  ) {
    redirect("/forbidden");
  }

  const parsed = anomalyFormSchema.safeParse(formObject(formData));
  const rawReturnTo = String(formData.get("returnTo") ?? "/anomalies");
  const fallback =
    rawReturnTo.startsWith("/") && !rawReturnTo.startsWith("//")
      ? rawReturnTo
      : "/anomalies";
  if (!parsed.success) fail(fallback, firstError(parsed.error));

  const equipmentRow = await db
    .select({ id: equipment.id, siteId: equipment.siteId })
    .from(equipment)
    .where(
      and(eq(equipment.id, parsed.data.equipmentId), eq(equipment.organizationId, actor.organizationId)),
    )
    .limit(1);
  if (!equipmentRow[0]) fail(fallback, "Équipement invalide.");
  const scope = await getVisibleSiteIds(actor);
  if (!scope.all && !scope.ids.includes(equipmentRow[0].siteId)) {
    fail(fallback, "Équipement hors périmètre.");
  }

  if (parsed.data.workOrderId) {
    const workOrder = await loadWorkOrder(actor, parsed.data.workOrderId);
    if (!workOrder || workOrder.siteId !== equipmentRow[0].siteId) {
      fail(fallback, "Intervention invalide pour cet équipement.");
    }
  }

  if (parsed.data.responsibleId) {
    const member = await db
      .select({ id: memberships.id })
      .from(memberships)
      .where(
        and(
          eq(memberships.userId, parsed.data.responsibleId),
          eq(memberships.organizationId, actor.organizationId),
          eq(memberships.isActive, true),
        ),
      )
      .limit(1);
    if (!member[0]) fail(fallback, "Responsable invalide.");
  }

  if (parsed.data.checklistResponseId) {
    const response = await db
      .select({ equipmentId: checklists.equipmentId })
      .from(checklistResponses)
      .innerJoin(checklistItems, eq(checklistResponses.checklistItemId, checklistItems.id))
      .innerJoin(checklists, eq(checklistItems.checklistId, checklists.id))
      .where(eq(checklistResponses.id, parsed.data.checklistResponseId))
      .limit(1);
    if (!response[0] || response[0].equipmentId !== parsed.data.equipmentId) {
      fail(fallback, "Réponse de contrôle invalide.");
    }
    const existingAnomaly = await db
      .select({ id: anomalies.id })
      .from(anomalies)
      .where(eq(anomalies.checklistResponseId, parsed.data.checklistResponseId))
      .limit(1);
    if (existingAnomaly[0]) {
      redirect(`/anomalies/${existingAnomaly[0].id}`);
    }
  }

  const reference = `ANO-${new Date().getFullYear()}-${Date.now().toString().slice(-6)}`;
  const [created] = await db
    .insert(anomalies)
    .values({
      organizationId: actor.organizationId,
      workOrderId: parsed.data.workOrderId,
      equipmentId: parsed.data.equipmentId,
      checklistResponseId: parsed.data.checklistResponseId,
      reference,
      title: parsed.data.title,
      description: parsed.data.description,
      severity: parsed.data.severity,
      priority: parsed.data.priority,
      status: "open",
      detectedBy: actor.userId,
      detectedAt: new Date(),
      responsibleId: parsed.data.responsibleId,
      dueDate: parsed.data.dueDate,
    })
    .returning({ id: anomalies.id });

  await audit(actor, "create", "anomaly", created.id, { ...parsed.data, reference });
  revalidatePath("/anomalies");
  revalidatePath("/dashboard");
  if (parsed.data.workOrderId) revalidatePath(`/work-orders/${parsed.data.workOrderId}`);
  redirect(`/anomalies/${created.id}`);
}

export async function updateAnomalyStatusAction(formData: FormData): Promise<void> {
  const actor = await requireActor();
  const anomalyId = String(formData.get("anomalyId") ?? "");
  const status = String(formData.get("status") ?? "");
  const anomaly = await loadAnomaly(actor, anomalyId);
  if (!anomaly || !canManageAnomaly(actor)) redirect("/forbidden");

  const allowed = ["acknowledged", "action_planned", "in_progress"];
  if (!allowed.includes(status)) fail(`/anomalies/${anomalyId}`, "Statut non autorisé.");
  if (["validated", "closed"].includes(anomaly.status)) {
    fail(`/anomalies/${anomalyId}`, "Cette anomalie est déjà clôturée.");
  }

  await db
    .update(anomalies)
    .set({ status: status as "acknowledged" | "action_planned" | "in_progress", updatedAt: new Date() })
    .where(eq(anomalies.id, anomalyId));
  await audit(actor, "update", "anomaly", anomalyId, { status });
  revalidatePath(`/anomalies/${anomalyId}`);
  redirect(`/anomalies/${anomalyId}`);
}

export async function resolveAnomalyAction(formData: FormData): Promise<void> {
  const actor = await requireActor();
  const anomalyId = String(formData.get("anomalyId") ?? "");
  const anomaly = await loadAnomaly(actor, anomalyId);
  if (!anomaly || !canManageAnomaly(actor)) redirect("/forbidden");
  const parsed = anomalyResolutionFormSchema.safeParse(formObject(formData));
  if (!parsed.success) fail(`/anomalies/${anomalyId}`, firstError(parsed.error));
  if (["validated", "closed"].includes(anomaly.status)) {
    fail(`/anomalies/${anomalyId}`, "Cette anomalie est déjà clôturée.");
  }

  const now = new Date();
  try {
    await db.transaction(async (tx) => {
      const [updated] = await tx
        .update(anomalies)
        .set({
          status: "resolved",
          resolvedAt: now,
          resolutionEvidence: parsed.data.resolutionEvidence,
          updatedAt: now,
        })
        .where(
          and(
            eq(anomalies.id, anomalyId),
            inArray(anomalies.status, [
              "open",
              "acknowledged",
              "action_planned",
              "in_progress",
            ]),
          ),
        )
        .returning({ id: anomalies.id });

      if (!updated) throw new Error("ANOMALY_NOT_RESOLVABLE");

      await writeAuditTx(tx, {
        organizationId: actor.organizationId,
        actorId: actor.userId,
        action: "update",
        entityType: "anomaly",
        entityId: anomalyId,
        before: { status: anomaly.status },
        after: {
          status: "resolved",
          resolutionEvidence: parsed.data.resolutionEvidence,
          resolvedAt: now.toISOString(),
        },
      });
    });
  } catch (error) {
    if (error instanceof Error && error.message === "ANOMALY_NOT_RESOLVABLE") {
      fail(`/anomalies/${anomalyId}`, "L'anomalie n'est plus dans un état résolvable.");
    }
    fail(`/anomalies/${anomalyId}`, "La résolution n'a pas pu être enregistrée.");
  }

  revalidatePath(`/anomalies/${anomalyId}`);
  revalidatePath("/dashboard");
  redirect(`/anomalies/${anomalyId}`);
}

export async function validateAnomalyResolutionAction(formData: FormData): Promise<void> {
  const actor = await requireActor();
  requirePermission(actor, PERMISSIONS.VALIDATION_PERFORM);
  const anomalyId = String(formData.get("anomalyId") ?? "");
  const anomaly = await loadAnomaly(actor, anomalyId);
  if (!anomaly) redirect("/forbidden");
  if (anomaly.status !== "resolved") {
    fail(`/anomalies/${anomalyId}`, "L'anomalie doit être résolue avant validation.");
  }
  if (!anomaly.resolutionEvidence) {
    fail(`/anomalies/${anomalyId}`, "Une preuve de résolution est requise.");
  }
  if (anomaly.detectedBy === actor.userId) {
    fail(`/anomalies/${anomalyId}`, "Le déclarant ne peut pas valider sa propre anomalie.");
  }
  if (anomaly.severity === "critical" && anomaly.responsibleId === actor.userId) {
    fail(`/anomalies/${anomalyId}`, "Le responsable de l'anomalie ne peut pas la valider.");
  }

  const now = new Date();
  try {
    await db.transaction(async (tx) => {
      const [updated] = await tx
        .update(anomalies)
        .set({
          status: "validated",
          resolutionValidatedBy: actor.userId,
          resolutionValidatedAt: now,
          updatedAt: now,
        })
        .where(and(eq(anomalies.id, anomalyId), eq(anomalies.status, "resolved")))
        .returning({ id: anomalies.id });

      if (!updated) throw new Error("ANOMALY_NOT_RESOLVED");

      await writeAuditTx(tx, {
        organizationId: actor.organizationId,
        actorId: actor.userId,
        action: "validate",
        entityType: "anomaly",
        entityId: anomalyId,
        after: {
          status: "validated",
          resolutionValidatedBy: actor.userId,
          resolutionValidatedAt: now.toISOString(),
        },
      });
    });
  } catch (error) {
    if (error instanceof Error && error.message === "ANOMALY_NOT_RESOLVED") {
      fail(`/anomalies/${anomalyId}`, "L'anomalie n'est plus dans l'état résolu.");
    }
    fail(`/anomalies/${anomalyId}`, "La validation n'a pas pu être enregistrée.");
  }

  revalidatePath(`/anomalies/${anomalyId}`);
  revalidatePath("/dashboard");
  redirect(`/anomalies/${anomalyId}`);
}

export async function closeAnomalyAction(formData: FormData): Promise<void> {
  const actor = await requireActor();
  const anomalyId = String(formData.get("anomalyId") ?? "");
  const anomaly = await loadAnomaly(actor, anomalyId);
  if (!anomaly || !canManageAnomaly(actor)) redirect("/forbidden");
  if (anomaly.severity === "critical" && anomaly.status !== "validated") {
    fail(`/anomalies/${anomalyId}`, "Une anomalie critique doit être validée avant clôture.");
  }
  if (!["resolved", "validated", "closed"].includes(anomaly.status)) {
    fail(`/anomalies/${anomalyId}`, "L'anomalie doit être résolue avant clôture.");
  }
  if (anomaly.status === "closed") {
    fail(`/anomalies/${anomalyId}`, "Cette anomalie est déjà clôturée.");
  }
  if (
    anomaly.severity === "critical" &&
    anomaly.resolutionValidatedBy === actor.userId
  ) {
    fail(
      `/anomalies/${anomalyId}`,
      "Le validateur de la résolution ne peut pas clôturer lui-même l'anomalie critique.",
    );
  }

  const now = new Date();
  try {
    await db.transaction(async (tx) => {
      const [updated] = await tx
        .update(anomalies)
        .set({ status: "closed", updatedAt: now })
        .where(
          and(
            eq(anomalies.id, anomalyId),
            inArray(anomalies.status, ["resolved", "validated"]),
          ),
        )
        .returning({ id: anomalies.id });

      if (!updated) throw new Error("ANOMALY_NOT_CLOSABLE");

      await writeAuditTx(tx, {
        organizationId: actor.organizationId,
        actorId: actor.userId,
        action: "update",
        entityType: "anomaly",
        entityId: anomalyId,
        before: { status: anomaly.status },
        after: { status: "closed" },
      });
    });
  } catch (error) {
    if (error instanceof Error && error.message === "ANOMALY_NOT_CLOSABLE") {
      fail(`/anomalies/${anomalyId}`, "L'anomalie n'est plus dans un état clôturable.");
    }
    fail(`/anomalies/${anomalyId}`, "La clôture n'a pas pu être enregistrée.");
  }

  revalidatePath(`/anomalies/${anomalyId}`);
  revalidatePath("/dashboard");
  redirect(`/anomalies/${anomalyId}`);
}

/* -------------------------------------------------------------------------- */
/* Actions correctives                                                        */
/* -------------------------------------------------------------------------- */

export async function createCorrectiveActionAction(formData: FormData): Promise<void> {  const actor = await requireActor();
  const anomalyId = String(formData.get("anomalyId") ?? "");
  const anomaly = await loadAnomaly(actor, anomalyId);
  if (!anomaly || !canManageAnomaly(actor)) redirect("/forbidden");
  const parsed = correctiveActionFormSchema.safeParse(formObject(formData));
  if (!parsed.success) fail(`/anomalies/${anomalyId}`, firstError(parsed.error));

  if (parsed.data.ownerId) {
    const member = await db
      .select({ id: memberships.id })
      .from(memberships)
      .where(
        and(
          eq(memberships.userId, parsed.data.ownerId),
          eq(memberships.organizationId, actor.organizationId),
          eq(memberships.isActive, true),
        ),
      )
      .limit(1);
    if (!member[0]) fail(`/anomalies/${anomalyId}`, "Responsable invalide.");
  }

  const [created] = await db
    .insert(correctiveActions)
    .values({
      anomalyId,
      description: parsed.data.description,
      ownerId: parsed.data.ownerId,
      dueDate: parsed.data.dueDate,
      status: "planned",
    })
    .returning({ id: correctiveActions.id });

  await audit(actor, "create", "corrective_action", created.id, { ...parsed.data });
  revalidatePath(`/anomalies/${anomalyId}`);
  redirect(`/anomalies/${anomalyId}`);
}

export async function updateCorrectiveActionStatusAction(formData: FormData): Promise<void> {
  const actor = await requireActor();
  const actionId = String(formData.get("actionId") ?? "");
  const status = String(formData.get("status") ?? "");
  const rows = await db
    .select({ anomalyId: correctiveActions.anomalyId })
    .from(correctiveActions)
    .where(eq(correctiveActions.id, actionId))
    .limit(1);
  if (!rows[0]) redirect("/forbidden");
  const anomaly = await loadAnomaly(actor, rows[0].anomalyId);
  if (!anomaly || !canManageAnomaly(actor)) redirect("/forbidden");

  const allowed = ["planned", "in_progress", "done", "cancelled"];
  if (!allowed.includes(status)) fail(`/anomalies/${anomaly.id}`, "Statut d'action invalide.");
  await db
    .update(correctiveActions)
    .set({
      status: status as "planned" | "in_progress" | "done" | "cancelled",
      completedAt: status === "done" ? new Date() : null,
      updatedAt: new Date(),
    })
    .where(eq(correctiveActions.id, actionId));

  await audit(actor, "update", "corrective_action", actionId, { status });
  revalidatePath(`/anomalies/${anomaly.id}`);
  redirect(`/anomalies/${anomaly.id}`);
}

export async function verifyCorrectiveActionAction(formData: FormData): Promise<void> {
  const actor = await requireActor();
  requirePermission(actor, PERMISSIONS.VALIDATION_PERFORM);
  const actionId = String(formData.get("actionId") ?? "");
  const rows = await db
    .select({ anomalyId: correctiveActions.anomalyId, status: correctiveActions.status })
    .from(correctiveActions)
    .where(eq(correctiveActions.id, actionId))
    .limit(1);
  if (!rows[0]) redirect("/forbidden");
  const anomaly = await loadAnomaly(actor, rows[0].anomalyId);
  if (!anomaly) redirect("/forbidden");
  if (rows[0].status !== "done") {
    fail(`/anomalies/${anomaly.id}`, "L'action doit être réalisée avant vérification.");
  }

  await db
    .update(correctiveActions)
    .set({ status: "verified", verifiedBy: actor.userId, verifiedAt: new Date(), updatedAt: new Date() })
    .where(eq(correctiveActions.id, actionId));
  await audit(actor, "validate", "corrective_action", actionId, { status: "verified" });
  revalidatePath(`/anomalies/${anomaly.id}`);
  redirect(`/anomalies/${anomaly.id}`);
}

/* -------------------------------------------------------------------------- */
/* Autorisations                                                              */
/* -------------------------------------------------------------------------- */

export async function requestAuthorizationAction(formData: FormData): Promise<void> {
  const actor = await requireActor();
  const workOrderId = String(formData.get("workOrderId") ?? "");
  if (!can(actor, PERMISSIONS.WORK_ORDER_MANAGE) && !can(actor, PERMISSIONS.WORK_ORDER_EXECUTE)) {
    redirect("/forbidden");
  }
  const workOrder = await loadWorkOrder(actor, workOrderId);
  if (!workOrder) redirect("/forbidden");
  const parsed = authorizationFormSchema.safeParse(formObject(formData));
  if (!parsed.success) fail(`/work-orders/${workOrderId}`, firstError(parsed.error));

  if (parsed.data.equipmentId) {
    const equipmentRow = await db
      .select({ siteId: equipment.siteId })
      .from(equipment)
      .where(
        and(eq(equipment.id, parsed.data.equipmentId), eq(equipment.organizationId, actor.organizationId)),
      )
      .limit(1);
    if (!equipmentRow[0] || equipmentRow[0].siteId !== workOrder.siteId) {
      fail(`/work-orders/${workOrderId}`, "Équipement invalide pour ce site.");
    }
  }

  const [created] = await db
    .insert(authorizations)
    .values({
      organizationId: actor.organizationId,
      workOrderId,
      equipmentId: parsed.data.equipmentId,
      operationType: parsed.data.operationType,
      status: "requested",
      requestedBy: actor.userId,
      justification: parsed.data.justification,
      compensatingMeasures: parsed.data.compensatingMeasures,
      startsAt: new Date(parsed.data.startsAt),
      endsAt: new Date(parsed.data.endsAt),
    })
    .returning({ id: authorizations.id });

  await audit(actor, "create", "authorization", created.id, { ...parsed.data, workOrderId });
  revalidatePath(`/work-orders/${workOrderId}`);
  revalidatePath("/authorizations");
  redirect(`/work-orders/${workOrderId}`);
}

export async function decideAuthorizationAction(formData: FormData): Promise<void> {
  const actor = await requireActor();
  requirePermission(actor, PERMISSIONS.AUTHORIZATION_APPROVE);
  const authorizationId = String(formData.get("authorizationId") ?? "");
  const decision = String(formData.get("decision") ?? "");
  const rows = await db
    .select({
      id: authorizations.id,
      status: authorizations.status,
      workOrderId: authorizations.workOrderId,
      siteId: workOrders.siteId,
    })
    .from(authorizations)
    .innerJoin(workOrders, eq(authorizations.workOrderId, workOrders.id))
    .where(
      and(
        eq(authorizations.id, authorizationId),
        eq(authorizations.organizationId, actor.organizationId),
      ),
    )
    .limit(1);
  const authorization = rows[0];
  if (!authorization) redirect("/forbidden");
  const scope = await getVisibleSiteIds(actor);
  if (!scope.all && !scope.ids.includes(authorization.siteId)) redirect("/forbidden");
  if (!["approved", "rejected"].includes(decision)) {
    fail(`/work-orders/${authorization.workOrderId}`, "Décision invalide.");
  }

  await db
    .update(authorizations)
    .set({
      status: decision === "approved" ? "active" : "rejected",
      authorizedBy: actor.userId,
      approvedAt: new Date(),
      updatedAt: new Date(),
    })
    .where(eq(authorizations.id, authorizationId));
  await audit(actor, "authorize", "authorization", authorizationId, { decision });
  revalidatePath(`/work-orders/${authorization.workOrderId}`);
  revalidatePath("/authorizations");
  redirect(`/work-orders/${authorization.workOrderId}`);
}

export async function restoreAuthorizationAction(formData: FormData): Promise<void> {
  const actor = await requireActor();
  requirePermission(actor, PERMISSIONS.AUTHORIZATION_APPROVE);
  const authorizationId = String(formData.get("authorizationId") ?? "");
  const proof = String(formData.get("restorationProof") ?? "").trim();
  if (proof.length < 5) {
    fail("/authorizations", "Preuve de remise en service requise.");
  }
  const rows = await db
    .select({
      id: authorizations.id,
      status: authorizations.status,
      workOrderId: authorizations.workOrderId,
      siteId: workOrders.siteId,
    })
    .from(authorizations)
    .innerJoin(workOrders, eq(authorizations.workOrderId, workOrders.id))
    .where(
      and(
        eq(authorizations.id, authorizationId),
        eq(authorizations.organizationId, actor.organizationId),
      ),
    )
    .limit(1);
  const authorization = rows[0];
  if (!authorization) redirect("/forbidden");
  const scope = await getVisibleSiteIds(actor);
  if (!scope.all && !scope.ids.includes(authorization.siteId)) redirect("/forbidden");

  await db
    .update(authorizations)
    .set({
      status: "restored",
      restorationProof: proof,
      restoredAt: new Date(),
      updatedAt: new Date(),
    })
    .where(eq(authorizations.id, authorizationId));
  await audit(actor, "authorize", "authorization", authorizationId, { status: "restored" });
  revalidatePath(`/work-orders/${authorization.workOrderId}`);
  revalidatePath("/authorizations");
  redirect(`/work-orders/${authorization.workOrderId}`);
}

/* -------------------------------------------------------------------------- */
/* Points d'arrêt                                                             */
/* -------------------------------------------------------------------------- */

export async function createStopPointAction(formData: FormData): Promise<void> {
  const actor = await requireActor();
  requirePermission(actor, PERMISSIONS.WORK_ORDER_MANAGE);
  const workOrderId = String(formData.get("workOrderId") ?? "");
  const workOrder = await loadWorkOrder(actor, workOrderId);
  if (!workOrder) redirect("/forbidden");
  const parsed = stopPointFormSchema.safeParse(formObject(formData));
  if (!parsed.success) fail(`/work-orders/${workOrderId}`, firstError(parsed.error));

  if (parsed.data.authorizationId) {
    const authorization = await db
      .select({ workOrderId: authorizations.workOrderId })
      .from(authorizations)
      .where(eq(authorizations.id, parsed.data.authorizationId))
      .limit(1);
    if (!authorization[0] || authorization[0].workOrderId !== workOrderId) {
      fail(`/work-orders/${workOrderId}`, "Autorisation invalide.");
    }
  }

  const [created] = await db
    .insert(stopPoints)
    .values({
      workOrderId,
      authorizationId: parsed.data.authorizationId,
      label: parsed.data.label,
      status: "pending",
      blocking: true,
    })
    .returning({ id: stopPoints.id });

  await audit(actor, "create", "stop_point", created.id, { ...parsed.data, workOrderId });
  revalidatePath(`/work-orders/${workOrderId}`);
  redirect(`/work-orders/${workOrderId}`);
}

export async function releaseStopPointAction(formData: FormData): Promise<void> {
  const actor = await requireActor();
  const stopPointId = String(formData.get("stopPointId") ?? "");
  const proof = String(formData.get("proof") ?? "").trim();
  if (proof.length < 5) fail(`/work-orders/${String(formData.get("workOrderId") ?? "")}`, "Preuve de levée requise.");

  const rows = await db
    .select({
      id: stopPoints.id,
      status: stopPoints.status,
      workOrderId: stopPoints.workOrderId,
      siteId: workOrders.siteId,
    })
    .from(stopPoints)
    .innerJoin(workOrders, eq(stopPoints.workOrderId, workOrders.id))
    .where(and(eq(stopPoints.id, stopPointId), eq(workOrders.organizationId, actor.organizationId)))
    .limit(1);
  const stopPoint = rows[0];
  if (!stopPoint) redirect("/forbidden");
  const scope = await getVisibleSiteIds(actor);
  if (!scope.all && !scope.ids.includes(stopPoint.siteId)) redirect("/forbidden");
  if (
    !can(actor, PERMISSIONS.WORK_ORDER_MANAGE) &&
    !can(actor, PERMISSIONS.AUTHORIZATION_APPROVE)
  ) {
    redirect("/forbidden");
  }

  await db
    .update(stopPoints)
    .set({
      status: "released",
      releasedBy: actor.userId,
      releasedAt: new Date(),
      proof,
      updatedAt: new Date(),
    })
    .where(eq(stopPoints.id, stopPointId));
  await audit(actor, "update", "stop_point", stopPointId, { status: "released" });
  revalidatePath(`/work-orders/${stopPoint.workOrderId}`);
  redirect(`/work-orders/${stopPoint.workOrderId}`);
}

/* -------------------------------------------------------------------------- */
/* Matrice de gravité des anomalies                                           */
/* -------------------------------------------------------------------------- */

export async function createAnomalySeverityRuleAction(formData: FormData): Promise<void> {
  const actor = await requireActor();
  requirePermission(actor, PERMISSIONS.ANOMALY_MANAGE);
  const parsed = anomalySeverityRuleFormSchema.safeParse(formObject(formData));
  if (!parsed.success) fail("/anomalies/rules", firstError(parsed.error));

  if (parsed.data.equipmentCategoryId) {
    const category = await db
      .select({ id: equipmentCategories.id })
      .from(equipmentCategories)
      .where(
        and(
          eq(equipmentCategories.id, parsed.data.equipmentCategoryId),
          eq(equipmentCategories.organizationId, actor.organizationId),
        ),
      )
      .limit(1);
    if (!category[0]) fail("/anomalies/rules", "Famille d'équipement invalide.");
  }

  const [created] = await db
    .insert(anomalySeverityRules)
    .values({
      organizationId: actor.organizationId,
      equipmentCategoryId: parsed.data.equipmentCategoryId,
      label: parsed.data.label,
      severity: parsed.data.severity,
      priority: parsed.data.priority,
      isActive: parsed.data.isActive,
    })
    .returning({ id: anomalySeverityRules.id });

  await audit(actor, "create", "anomaly_severity_rule", created.id, { ...parsed.data });
  revalidatePath("/anomalies/rules");
  redirect("/anomalies/rules");
}

export async function uploadAnomalyAttachmentAction(formData: FormData): Promise<void> {
  const actor = await requireActor();
  const anomalyId = String(formData.get("anomalyId") ?? "");
  const anomaly = await loadAnomaly(actor, anomalyId);
  if (!anomaly || !canManageAnomaly(actor)) redirect("/forbidden");

  const file = formData.get("document");
  if (!(file instanceof File)) fail(`/anomalies/${anomalyId}`, "Aucun justificatif fourni.");

  let stored;
  try {
    stored = await storeDocument(file, actor.organizationId);
  } catch (error) {
    fail(`/anomalies/${anomalyId}`, error instanceof Error ? error.message : "Fichier invalide.");
  }

  const [attachment] = await db
    .insert(attachments)
    .values({
      organizationId: actor.organizationId,
      uploadedBy: actor.userId,
      kind: stored.mimeType.startsWith("image/") ? "photo" : "document",
      fileName: stored.fileName,
      storageKey: stored.storageKey,
      mimeType: stored.mimeType,
      sizeBytes: stored.sizeBytes,
      sha256: stored.sha256,
    })
    .returning({ id: attachments.id });

  await db.insert(anomalyAttachments).values({ anomalyId, attachmentId: attachment.id });
  await audit(actor, "create", "anomaly_attachment", anomalyId, { fileName: stored.fileName });
  revalidatePath(`/anomalies/${anomalyId}`);
  redirect(`/anomalies/${anomalyId}`);
}

export async function uploadCorrectiveActionAttachmentAction(formData: FormData): Promise<void> {
  const actor = await requireActor();
  const actionId = String(formData.get("actionId") ?? "");
  const rows = await db
    .select({ anomalyId: correctiveActions.anomalyId })
    .from(correctiveActions)
    .where(eq(correctiveActions.id, actionId))
    .limit(1);
  if (!rows[0]) redirect("/forbidden");
  const anomaly = await loadAnomaly(actor, rows[0].anomalyId);
  if (!anomaly || !canManageAnomaly(actor)) redirect("/forbidden");

  const file = formData.get("document");
  if (!(file instanceof File)) fail(`/anomalies/${anomaly.id}`, "Aucun justificatif fourni.");

  let stored;
  try {
    stored = await storeDocument(file, actor.organizationId);
  } catch (error) {
    fail(`/anomalies/${anomaly.id}`, error instanceof Error ? error.message : "Fichier invalide.");
  }

  const [attachment] = await db
    .insert(attachments)
    .values({
      organizationId: actor.organizationId,
      uploadedBy: actor.userId,
      kind: stored.mimeType.startsWith("image/") ? "photo" : "document",
      fileName: stored.fileName,
      storageKey: stored.storageKey,
      mimeType: stored.mimeType,
      sizeBytes: stored.sizeBytes,
      sha256: stored.sha256,
    })
    .returning({ id: attachments.id });

  await db
    .insert(correctiveActionAttachments)
    .values({ correctiveActionId: actionId, attachmentId: attachment.id });
  await audit(actor, "create", "corrective_action_attachment", actionId, {
    fileName: stored.fileName,
  });
  revalidatePath(`/anomalies/${anomaly.id}`);
  redirect(`/anomalies/${anomaly.id}`);
}

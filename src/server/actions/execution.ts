"use server";

import { createHash } from "node:crypto";
import { and, eq, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/db";
import {
  attachments,
  checklistItems,
  checklistResponseAttachments,
  checklistResponses,
  checklists,
  equipment,
  measurementThresholds,
  measurements,
  memberships,
  procedureRequests,
  signatures,
  sites,
  workOrderAssignments,
  workOrderEquipment,
  workOrders,
} from "@/db/schema";
import { PERMISSIONS } from "@/lib/permissions";
import { computeMeasurementResult } from "@/lib/measurements";
import {
  checklistResponseFormSchema,
  formObject,
  measurementFormSchema,
  workOrderFormSchema,
} from "@/lib/validation";
import { can, requireActor, requirePermission } from "@/server/auth/actor";
import { getVisibleSiteIds } from "@/server/auth/scope";
import { writeAudit } from "@/server/audit";
import { generateChecklistsForWorkOrder } from "@/server/services/procedures";
import {
  closureBlockerMessages,
  getChecklistPhaseGateBlockers,
  getWorkOrderClosureBlockers,
  recalculateChecklistApplicability,
} from "@/server/services/execution";
import { ensureValidationCycle } from "@/server/services/validation";
import { storeDocument } from "@/server/storage";

function fail(path: string, message: string): never {
  const separator = path.includes("?") ? "&" : "?";
  redirect(`${path}${separator}error=${encodeURIComponent(message)}`);
}

function firstError(error: { issues: Array<{ message: string }> }): string {
  return error.issues[0]?.message ?? "Données invalides.";
}

async function audit(
  actor: Awaited<ReturnType<typeof requireActor>>,
  action: "create" | "update" | "validate",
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
  });
}

async function loadWorkOrder(
  actor: Awaited<ReturnType<typeof requireActor>>,
  workOrderId: string,
) {
  const rows = await db
    .select({
      id: workOrders.id,
      reference: workOrders.reference,
      status: workOrders.status,
      priority: workOrders.priority,
      siteId: workOrders.siteId,
      customerId: workOrders.customerId,
      organizationId: workOrders.organizationId,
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

function canExecute(
  actor: Awaited<ReturnType<typeof requireActor>>,
): boolean {
  return can(actor, PERMISSIONS.WORK_ORDER_EXECUTE) || can(actor, PERMISSIONS.WORK_ORDER_MANAGE);
}

async function loadResponseContext(
  actor: Awaited<ReturnType<typeof requireActor>>,
  responseId: string,
) {
  const rows = await db
    .select({
      responseId: checklistResponses.id,
      result: checklistResponses.result,
      itemId: checklistItems.id,
      itemLabel: checklistItems.label,
      checklistId: checklists.id,
      workOrderId: workOrders.id,
      workOrderStatus: workOrders.status,
      siteId: workOrders.siteId,
      equipmentId: equipment.id,
      equipmentCategoryId: equipment.categoryId,
    })
    .from(checklistResponses)
    .innerJoin(checklistItems, eq(checklistResponses.checklistItemId, checklistItems.id))
    .innerJoin(checklists, eq(checklistItems.checklistId, checklists.id))
    .innerJoin(workOrders, eq(checklists.workOrderId, workOrders.id))
    .leftJoin(equipment, eq(checklists.equipmentId, equipment.id))
    .where(
      and(
        eq(checklistResponses.id, responseId),
        eq(workOrders.organizationId, actor.organizationId),
      ),
    )
    .limit(1);

  const context = rows[0];
  if (!context) return null;
  const scope = await getVisibleSiteIds(actor);
  if (!scope.all && !scope.ids.includes(context.siteId)) return null;
  return context;
}

/* -------------------------------------------------------------------------- */
/* Ordres de travail                                                          */
/* -------------------------------------------------------------------------- */

export async function createWorkOrderAction(formData: FormData): Promise<void> {
  const actor = await requireActor();
  requirePermission(actor, PERMISSIONS.WORK_ORDER_MANAGE);
  const parsed = workOrderFormSchema.safeParse(formObject(formData));
  if (!parsed.success) fail("/work-orders/new", firstError(parsed.error));

  const site = await db
    .select({ id: sites.id, customerId: sites.customerId, businessUnitId: sites.businessUnitId })
    .from(sites)
    .where(and(eq(sites.id, parsed.data.siteId), eq(sites.organizationId, actor.organizationId)))
    .limit(1);
  if (!site[0]) fail("/work-orders/new", "Site invalide.");

  const scope = await getVisibleSiteIds(actor);
  if (!scope.all && !scope.ids.includes(site[0].id)) fail("/work-orders/new", "Site hors périmètre.");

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
    if (!member[0]) fail("/work-orders/new", "Responsable invalide.");
  }

  const reference = `WO-${new Date().getFullYear()}-${Date.now().toString().slice(-6)}`;
  const [created] = await db
    .insert(workOrders)
    .values({
      organizationId: actor.organizationId,
      businessUnitId: site[0].businessUnitId,
      customerId: site[0].customerId,
      siteId: site[0].id,
      reference,
      type: parsed.data.type,
      status: "planned",
      priority: parsed.data.priority,
      title: parsed.data.title,
      description: parsed.data.description,
      scheduledDate: parsed.data.scheduledDate,
      createdBy: actor.userId,
      responsibleId: parsed.data.responsibleId,
    })
    .returning({ id: workOrders.id });

  await audit(actor, "create", "work_order", created.id, { ...parsed.data, reference });
  revalidatePath("/work-orders");
  revalidatePath("/dashboard");
  redirect(`/work-orders/${created.id}`);
}

export async function updateWorkOrderAction(formData: FormData): Promise<void> {
  const actor = await requireActor();
  requirePermission(actor, PERMISSIONS.WORK_ORDER_MANAGE);
  const workOrderId = String(formData.get("workOrderId") ?? "");
  const parsed = workOrderFormSchema.safeParse(formObject(formData));
  if (!parsed.success) fail(`/work-orders/${workOrderId}/edit`, firstError(parsed.error));

  const workOrder = await loadWorkOrder(actor, workOrderId);
  if (!workOrder) redirect("/forbidden");
  if (["closed", "cancelled"].includes(workOrder.status)) {
    fail(`/work-orders/${workOrderId}/edit`, "Une intervention clôturée ou annulée n'est plus modifiable.");
  }

  await db
    .update(workOrders)
    .set({
      type: parsed.data.type,
      priority: parsed.data.priority,
      title: parsed.data.title,
      description: parsed.data.description,
      scheduledDate: parsed.data.scheduledDate,
      responsibleId: parsed.data.responsibleId,
      updatedAt: new Date(),
      version: sql`${workOrders.version} + 1`,
    })
    .where(eq(workOrders.id, workOrderId));

  await audit(actor, "update", "work_order", workOrderId, { ...parsed.data });
  revalidatePath(`/work-orders/${workOrderId}`);
  revalidatePath("/work-orders");
  redirect(`/work-orders/${workOrderId}`);
}

export async function addWorkOrderAssignmentAction(formData: FormData): Promise<void> {
  const actor = await requireActor();
  requirePermission(actor, PERMISSIONS.WORK_ORDER_MANAGE);
  const workOrderId = String(formData.get("workOrderId") ?? "");
  const userId = String(formData.get("userId") ?? "");
  const roleOnJob = String(formData.get("roleOnJob") ?? "technician").slice(0, 40);
  const workOrder = await loadWorkOrder(actor, workOrderId);
  if (!workOrder) redirect("/forbidden");

  const member = await db
    .select({ id: memberships.id })
    .from(memberships)
    .where(
      and(
        eq(memberships.userId, userId),
        eq(memberships.organizationId, actor.organizationId),
        eq(memberships.isActive, true),
      ),
    )
    .limit(1);
  if (!member[0]) fail(`/work-orders/${workOrderId}`, "Utilisateur invalide.");

  await db
    .insert(workOrderAssignments)
    .values({ workOrderId, userId, roleOnJob })
    .onConflictDoNothing();

  await audit(actor, "update", "work_order_assignment", workOrderId, { userId, roleOnJob });
  revalidatePath(`/work-orders/${workOrderId}`);
  const generation = await generateChecklistsForWorkOrder(actor, workOrderId);
  const suffix =
    generation.ok && generation.created > 0
      ? `?generated=${generation.created}&skipped=${generation.skipped}&missing=${generation.missing.length}`
      : "";
  redirect(`/work-orders/${workOrderId}${suffix}`);
}

export async function removeWorkOrderAssignmentAction(formData: FormData): Promise<void> {
  const actor = await requireActor();
  requirePermission(actor, PERMISSIONS.WORK_ORDER_MANAGE);
  const workOrderId = String(formData.get("workOrderId") ?? "");
  const userId = String(formData.get("userId") ?? "");
  const workOrder = await loadWorkOrder(actor, workOrderId);
  if (!workOrder) redirect("/forbidden");

  await db
    .delete(workOrderAssignments)
    .where(
      and(
        eq(workOrderAssignments.workOrderId, workOrderId),
        eq(workOrderAssignments.userId, userId),
      ),
    );
  await audit(actor, "update", "work_order_assignment", workOrderId, { removedUserId: userId });
  revalidatePath(`/work-orders/${workOrderId}`);
  redirect(`/work-orders/${workOrderId}`);
}

export async function addWorkOrderEquipmentAction(formData: FormData): Promise<void> {
  const actor = await requireActor();
  requirePermission(actor, PERMISSIONS.WORK_ORDER_MANAGE);
  const workOrderId = String(formData.get("workOrderId") ?? "");
  const equipmentId = String(formData.get("equipmentId") ?? "");
  const workOrder = await loadWorkOrder(actor, workOrderId);
  if (!workOrder) redirect("/forbidden");

  const equipmentRow = await db
    .select({ id: equipment.id, siteId: equipment.siteId })
    .from(equipment)
    .where(
      and(eq(equipment.id, equipmentId), eq(equipment.organizationId, actor.organizationId)),
    )
    .limit(1);
  if (!equipmentRow[0] || equipmentRow[0].siteId !== workOrder.siteId) {
    fail(`/work-orders/${workOrderId}`, "Équipement invalide pour ce site.");
  }

  await db.insert(workOrderEquipment).values({ workOrderId, equipmentId }).onConflictDoNothing();
  await audit(actor, "update", "work_order_equipment", workOrderId, { equipmentId });
  revalidatePath(`/work-orders/${workOrderId}`);
  const generation = await generateChecklistsForWorkOrder(actor, workOrderId);
  const suffix = generation.ok
    ? `?generated=${generation.created}&skipped=${generation.skipped}&missing=${generation.missing.length}`
    : "";
  redirect(`/work-orders/${workOrderId}${suffix}`);
}

/* -------------------------------------------------------------------------- */
/* Cycle d'exécution                                                          */
/* -------------------------------------------------------------------------- */

export async function startWorkOrderAction(formData: FormData): Promise<void> {
  const actor = await requireActor();
  const workOrderId = String(formData.get("workOrderId") ?? "");
  const workOrder = await loadWorkOrder(actor, workOrderId);
  if (!workOrder || !canExecute(actor)) redirect("/forbidden");
  if (!["planned", "assigned"].includes(workOrder.status)) {
    fail(`/work-orders/${workOrderId}`, "Cette intervention ne peut pas être démarrée dans son état actuel.");
  }

  const generation = await generateChecklistsForWorkOrder(actor, workOrderId);
  if (!generation.ok) fail(`/work-orders/${workOrderId}`, generation.error);
  if (generation.missing.length > 0) {
    fail(
      `/work-orders/${workOrderId}`,
      `Impossible de démarrer : procédure manquante pour ${generation.missing
        .map((item) => `${item.internalRef} (${item.categoryName})`)
        .join(", ")}.`,
    );
  }

  await db
    .update(workOrders)
    .set({ status: "in_progress", startedAt: new Date(), updatedAt: new Date() })
    .where(eq(workOrders.id, workOrderId));
  await audit(actor, "update", "work_order", workOrderId, { status: "in_progress" });
  revalidatePath(`/work-orders/${workOrderId}`);
  revalidatePath("/dashboard");
  redirect(`/work-orders/${workOrderId}/execute`);
}

export async function completeWorkOrderAction(formData: FormData): Promise<void> {
  const actor = await requireActor();
  const workOrderId = String(formData.get("workOrderId") ?? "");
  const workOrder = await loadWorkOrder(actor, workOrderId);
  if (!workOrder || !canExecute(actor)) redirect("/forbidden");
  if (workOrder.status !== "in_progress") {
    fail(`/work-orders/${workOrderId}/execute`, "L'intervention doit être en cours pour être terminée.");
  }

  const checklistCount = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(checklists)
    .where(eq(checklists.workOrderId, workOrderId));
  if ((checklistCount[0]?.count ?? 0) === 0) {
    fail(`/work-orders/${workOrderId}/execute`, "Générez au moins une checklist avant de terminer l'intervention.");
  }

  const blockers = await getWorkOrderClosureBlockers(actor.organizationId, workOrderId);
  const blockerMessages = closureBlockerMessages(blockers);
  if (blockerMessages.length > 0) {
    fail(`/work-orders/${workOrderId}/execute`, blockerMessages.join(" · "));
  }

  await db
    .update(workOrders)
    .set({ status: "pending_validation", completedAt: new Date(), updatedAt: new Date() })
    .where(eq(workOrders.id, workOrderId));
  await ensureValidationCycle(actor.organizationId, workOrderId, workOrder.priority);
  await audit(actor, "update", "work_order", workOrderId, { status: "pending_validation" });
  revalidatePath(`/work-orders/${workOrderId}`);
  revalidatePath(`/work-orders/${workOrderId}/execute`);
  revalidatePath("/dashboard");
  redirect(`/work-orders/${workOrderId}?completed=1`);
}

/* -------------------------------------------------------------------------- */
/* Réponses de checklist                                                      */
/* -------------------------------------------------------------------------- */

async function loadItemContext(
  actor: Awaited<ReturnType<typeof requireActor>>,
  itemId: string,
) {
  const rows = await db
    .select({
      itemId: checklistItems.id,
      itemLabel: checklistItems.label,
      phaseKey: checklistItems.phaseKey,
      checklistId: checklists.id,
      workOrderId: workOrders.id,
      workOrderStatus: workOrders.status,
      siteId: workOrders.siteId,
    })
    .from(checklistItems)
    .innerJoin(checklists, eq(checklistItems.checklistId, checklists.id))
    .innerJoin(workOrders, eq(checklists.workOrderId, workOrders.id))
    .where(
      and(
        eq(checklistItems.id, itemId),
        eq(workOrders.organizationId, actor.organizationId),
      ),
    )
    .limit(1);

  const context = rows[0];
  if (!context) return null;
  const scope = await getVisibleSiteIds(actor);
  if (!scope.all && !scope.ids.includes(context.siteId)) return null;
  return context;
}

export async function respondChecklistItemAction(formData: FormData): Promise<void> {
  const actor = await requireActor();
  const itemId = String(formData.get("itemId") ?? "");
  const context = await loadItemContext(actor, itemId);
  if (!context || !canExecute(actor)) redirect("/forbidden");
  const path = `/work-orders/${context.workOrderId}/execute`;
  if (context.workOrderStatus !== "in_progress") {
    fail(path, "L'intervention doit être en cours pour saisir un contrôle.");
  }

  const parsed = checklistResponseFormSchema.safeParse(formObject(formData));
  if (!parsed.success) fail(path, firstError(parsed.error));

  const phaseBlockers = await getChecklistPhaseGateBlockers(
    context.checklistId,
    context.phaseKey,
  );
  if (phaseBlockers.length > 0) {
    const details = phaseBlockers
      .slice(0, 3)
      .map((blocker) => blocker.label)
      .join(", ");
    const suffix = phaseBlockers.length > 3 ? ` et ${phaseBlockers.length - 3} autre(s)` : "";
    fail(
      path,
      `Complétez d'abord les phases de préparation et de mise en sécurité : ${details}${suffix}.`,
    );
  }

  const now = new Date();
  await db
    .insert(checklistResponses)
    .values({
      checklistItemId: itemId,
      result: parsed.data.result,
      justification: parsed.data.justification,
      comment: parsed.data.comment,
      respondedBy: actor.userId,
      respondedAt: now,
    })
    .onConflictDoUpdate({
      target: checklistResponses.checklistItemId,
      set: {
        result: parsed.data.result,
        justification: parsed.data.justification,
        comment: parsed.data.comment,
        respondedBy: actor.userId,
        respondedAt: now,
        updatedAt: now,
      },
    });

  await recalculateChecklistApplicability(context.checklistId);

  await audit(actor, "update", "checklist_response", itemId, {
    workOrderId: context.workOrderId,
    result: parsed.data.result,
  });
  revalidatePath(path);
  redirect(`${path}#item-${itemId}`);
}

export async function addMeasurementAction(formData: FormData): Promise<void> {
  const actor = await requireActor();
  const responseId = String(formData.get("responseId") ?? "");
  const context = await loadResponseContext(actor, responseId);
  if (!context || !canExecute(actor)) redirect("/forbidden");
  const path = `/work-orders/${context.workOrderId}/execute`;
  if (context.workOrderStatus !== "in_progress") {
    fail(path, "L'intervention doit être en cours pour saisir une mesure.");
  }
  if (!context.equipmentId || !context.equipmentCategoryId) {
    fail(path, "Aucun équipement n'est rattaché à cette checklist.");
  }

  const parsed = measurementFormSchema.safeParse(formObject(formData));
  if (!parsed.success) fail(path, firstError(parsed.error));

  const thresholds = await db
    .select({
      minValue: measurementThresholds.minValue,
      maxValue: measurementThresholds.maxValue,
    })
    .from(measurementThresholds)
    .where(
      and(
        eq(measurementThresholds.organizationId, actor.organizationId),
        eq(measurementThresholds.equipmentCategoryId, context.equipmentCategoryId),
        eq(measurementThresholds.status, "validated"),
      ),
    )
    .limit(1);

  let result: "within_range" | "outside_range" | "indeterminate" = "indeterminate";
  const threshold = thresholds[0];
  if (threshold) {
    result = computeMeasurementResult(parsed.data.value, threshold);
  }

  await db.insert(measurements).values({
    organizationId: actor.organizationId,
    workOrderId: context.workOrderId,
    checklistResponseId: responseId,
    equipmentId: context.equipmentId,
    value: String(parsed.data.value),
    unit: parsed.data.unit,
    instrument: parsed.data.instrument,
    instrumentRef: parsed.data.instrumentRef,
    measuredAt: new Date(),
    technicianId: actor.userId,
    result,
    comment: parsed.data.comment,
  });

  await audit(actor, "create", "measurement", responseId, {
    workOrderId: context.workOrderId,
    value: parsed.data.value,
    unit: parsed.data.unit,
    result,
  });
  revalidatePath(path);
  redirect(`${path}#item-${context.itemId}`);
}

export async function uploadChecklistPhotoAction(formData: FormData): Promise<void> {
  const actor = await requireActor();
  const responseId = String(formData.get("responseId") ?? "");
  const context = await loadResponseContext(actor, responseId);
  if (!context || !canExecute(actor)) redirect("/forbidden");
  const path = `/work-orders/${context.workOrderId}/execute`;
  if (context.workOrderStatus !== "in_progress") {
    fail(path, "L'intervention doit être en cours pour ajouter une photo.");
  }

  const file = formData.get("photo");
  if (!(file instanceof File)) fail(path, "Aucune photo ou pièce jointe fournie.");
  const allowedTypes = ["image/jpeg", "image/png", "image/webp", "application/pdf", "text/plain"];
  if (!allowedTypes.includes(file.type)) {
    fail(path, "Format accepté : JPEG, PNG, WebP, PDF ou texte.");
  }

  let stored;
  try {
    stored = await storeDocument(file, actor.organizationId);
  } catch (error) {
    fail(path, error instanceof Error ? error.message : "Photo ou document invalide.");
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

  await db.insert(checklistResponseAttachments).values({
    checklistResponseId: responseId,
    attachmentId: attachment.id,
  });

  await audit(actor, "create", "checklist_response_attachment", responseId, {
    workOrderId: context.workOrderId,
    fileName: stored.fileName,
  });
  revalidatePath(path);
  redirect(`${path}#item-${context.itemId}`);
}

export async function signChecklistItemAction(formData: FormData): Promise<void> {
  const actor = await requireActor();
  const itemId = String(formData.get("itemId") ?? "");
  const comment = String(formData.get("comment") ?? "").trim().slice(0, 1000);
  const context = await loadItemContext(actor, itemId);
  if (!context || !canExecute(actor)) redirect("/forbidden");
  const path = `/work-orders/${context.workOrderId}/execute`;
  if (context.workOrderStatus !== "in_progress") {
    fail(path, "L'intervention doit être en cours pour signer un contrôle.");
  }

  const response = await db
    .select({ id: checklistResponses.id, result: checklistResponses.result })
    .from(checklistResponses)
    .where(eq(checklistResponses.checklistItemId, itemId))
    .limit(1);
  if (!response[0]?.result) {
    fail(path, "Enregistrez le résultat du contrôle avant de le signer.");
  }

  const existing = await db
    .select({ id: signatures.id })
    .from(signatures)
    .where(
      and(eq(signatures.documentType, "checklist_item"), eq(signatures.documentId, itemId)),
    )
    .limit(1);
  if (existing[0]) {
    fail(path, "Ce contrôle est déjà signé.");
  }

  const signedAt = new Date();
  const evidenceHash = createHash("sha256")
    .update(`${itemId}:${actor.userId}:${signedAt.toISOString()}:${comment}`)
    .digest("hex");

  await db.insert(signatures).values({
    signerId: actor.userId,
    signerName: actor.name,
    signerRole: actor.roleCodes.join(", ") || "technician",
    signedAt,
    documentType: "checklist_item",
    documentId: itemId,
    decision: "approved",
    comment: comment || "Signature simple de contrôle terrain.",
    evidenceHash,
  });

  await audit(actor, "validate", "checklist_item_signature", itemId, {
    workOrderId: context.workOrderId,
    evidenceHash,
  });
  revalidatePath(path);
  redirect(`${path}#item-${itemId}`);
}

export async function uploadMeasurementAttachmentAction(formData: FormData): Promise<void> {
  const actor = await requireActor();
  const measurementId = String(formData.get("measurementId") ?? "");
  const rows = await db
    .select({
      measurementId: measurements.id,
      workOrderId: measurements.workOrderId,
      siteId: workOrders.siteId,
      checklistResponseId: measurements.checklistResponseId,
      itemId: checklistItems.id,
    })
    .from(measurements)
    .innerJoin(workOrders, eq(measurements.workOrderId, workOrders.id))
    .leftJoin(checklistResponses, eq(measurements.checklistResponseId, checklistResponses.id))
    .leftJoin(checklistItems, eq(checklistResponses.checklistItemId, checklistItems.id))
    .where(
      and(
        eq(measurements.id, measurementId),
        eq(measurements.organizationId, actor.organizationId),
      ),
    )
    .limit(1);

  const measurement = rows[0];
  if (!measurement || !canExecute(actor)) redirect("/forbidden");
  const scope = await getVisibleSiteIds(actor);
  if (!scope.all && !scope.ids.includes(measurement.siteId)) redirect("/forbidden");
  if (measurement.workOrderId && !measurement.itemId) {
    fail(`/work-orders/${measurement.workOrderId}/execute`, "Contrôle d'origine introuvable.");
  }

  const path = `/work-orders/${measurement.workOrderId}/execute`;
  const file = formData.get("document");
  if (!(file instanceof File)) fail(path, "Aucun justificatif fourni.");

  let stored;
  try {
    stored = await storeDocument(file, actor.organizationId);
  } catch (error) {
    fail(path, error instanceof Error ? error.message : "Justificatif invalide.");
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
    .update(measurements)
    .set({ attachmentId: attachment.id, updatedAt: new Date() })
    .where(eq(measurements.id, measurementId));

  await audit(actor, "create", "measurement_attachment", measurementId, {
    workOrderId: measurement.workOrderId,
    fileName: stored.fileName,
  });
  revalidatePath(path);
  redirect(`${path}#item-${measurement.itemId}`);
}

/* -------------------------------------------------------------------------- */
/* Demande de fiche de contrôle manquante                                     */
/* -------------------------------------------------------------------------- */

export async function requestMissingProcedureAction(formData: FormData): Promise<void> {
  const actor = await requireActor();
  const workOrderId = String(formData.get("workOrderId") ?? "");
  const equipmentId = String(formData.get("equipmentId") ?? "");
  const message = String(formData.get("message") ?? "").trim().slice(0, 1000);
  const workOrder = await loadWorkOrder(actor, workOrderId);
  if (!workOrder) redirect("/forbidden");
  if (!canExecute(actor) && !can(actor, PERMISSIONS.WORK_ORDER_MANAGE)) {
    redirect("/forbidden");
  }

  const path = `/work-orders/${workOrderId}`;
  const equipmentRows = await db
    .select({
      equipmentId: workOrderEquipment.equipmentId,
      categoryId: equipment.categoryId,
    })
    .from(workOrderEquipment)
    .innerJoin(equipment, eq(workOrderEquipment.equipmentId, equipment.id))
    .where(
      and(
        eq(workOrderEquipment.workOrderId, workOrderId),
        eq(workOrderEquipment.equipmentId, equipmentId),
      ),
    )
    .limit(1);
  if (!equipmentRows[0]) fail(path, "Cet équipement n'est pas associé à l'intervention.");

  const existingChecklist = await db
    .select({ id: checklists.id })
    .from(checklists)
    .where(and(eq(checklists.workOrderId, workOrderId), eq(checklists.equipmentId, equipmentId)))
    .limit(1);
  if (existingChecklist[0]) {
    fail(path, "Une checklist existe déjà pour cet équipement.");
  }

  await db
    .insert(procedureRequests)
    .values({
      organizationId: actor.organizationId,
      workOrderId,
      equipmentId,
      equipmentCategoryId: equipmentRows[0].categoryId,
      requestedBy: actor.userId,
      message: message || null,
      status: "open",
    })
    .onConflictDoUpdate({
      target: [procedureRequests.workOrderId, procedureRequests.equipmentId],
      set: {
        message: message || null,
        status: "open",
        requestedBy: actor.userId,
        resolvedAt: null,
        updatedAt: new Date(),
      },
    });

  await audit(actor, "create", "procedure_request", equipmentId, {
    workOrderId,
    message: message || null,
  });
  revalidatePath(path);
  redirect(`${path}?requested=1`);
}

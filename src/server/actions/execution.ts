"use server";

import { and, eq, isNull, sql } from "drizzle-orm";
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
  sites,
  stopPoints,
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
  }).catch((error) => console.error("Audit exécution échoué", error));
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
  redirect(`/work-orders/${workOrderId}`);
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
  redirect(`/work-orders/${workOrderId}`);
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

  const blocking = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(stopPoints)
    .where(
      and(
        eq(stopPoints.workOrderId, workOrderId),
        eq(stopPoints.blocking, true),
        sql`${stopPoints.status} <> 'released'`,
      ),
    );
  if ((blocking[0]?.count ?? 0) > 0) {
    fail(`/work-orders/${workOrderId}/execute`, "Un point d'arrêt bloquant n'est pas levé.");
  }

  const checklistCount = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(checklists)
    .where(eq(checklists.workOrderId, workOrderId));
  if ((checklistCount[0]?.count ?? 0) === 0) {
    fail(`/work-orders/${workOrderId}/execute`, "Générez au moins une checklist avant de terminer l'intervention.");
  }

  const missing = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(checklistItems)
    .innerJoin(checklists, eq(checklistItems.checklistId, checklists.id))
    .leftJoin(checklistResponses, eq(checklistResponses.checklistItemId, checklistItems.id))
    .where(
      and(
        eq(checklists.workOrderId, workOrderId),
        eq(checklistItems.isMandatory, true),
        isNull(checklistResponses.result),
      ),
    );
  if ((missing[0]?.count ?? 0) > 0) {
    fail(
      `/work-orders/${workOrderId}/execute`,
      `${missing[0].count} contrôle(s) obligatoire(s) ne sont pas renseignés.`,
    );
  }

  await db
    .update(workOrders)
    .set({ status: "pending_validation", completedAt: new Date(), updatedAt: new Date() })
    .where(eq(workOrders.id, workOrderId));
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
  if (!(file instanceof File)) fail(path, "Aucune photo fournie.");
  if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
    fail(path, "La photo doit être au format JPEG, PNG ou WebP.");
  }

  let stored;
  try {
    stored = await storeDocument(file, actor.organizationId);
  } catch (error) {
    fail(path, error instanceof Error ? error.message : "Photo invalide.");
  }

  const [attachment] = await db
    .insert(attachments)
    .values({
      organizationId: actor.organizationId,
      uploadedBy: actor.userId,
      kind: "photo",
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

  await audit(actor, "create", "checklist_response_photo", responseId, {
    workOrderId: context.workOrderId,
    fileName: stored.fileName,
  });
  revalidatePath(path);
  redirect(`${path}#item-${context.itemId}`);
}

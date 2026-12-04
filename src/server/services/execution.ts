import { and, eq, inArray } from "drizzle-orm";
import { db } from "@/db";
import {
  attachments,
  checklistItems,
  checklistResponseAttachments,
  checklistResponses,
  checklists,
  customers,
  equipment,
  measurements,
  procedureVersions,
  procedures,
  sites,
  stopPoints,
  users,
  workOrders,
} from "@/db/schema";
import type { Actor } from "@/server/auth/actor";
import { getWorkOrderScopeCondition } from "@/server/auth/scope";

export type ExecutionItem = {
  id: string;
  position: number;
  label: string;
  isMandatory: boolean;
  requiresMeasurement: boolean;
  measurementUnit: string | null;
  requiresPhoto: boolean;
  requiresSignature: boolean;
  snapshot: Record<string, unknown>;
  response: {
    id: string;
    result: string | null;
    justification: string | null;
    comment: string | null;
    respondedAt: Date | null;
    responderName: string | null;
  } | null;
  measurements: Array<{
    id: string;
    value: string | null;
    unit: string;
    instrument: string | null;
    instrumentRef: string | null;
    result: string;
    measuredAt: Date;
    comment: string | null;
  }>;
  photos: Array<{
    id: string;
    attachmentId: string;
    fileName: string;
    mimeType: string;
  }>;
};

export type ExecutionChecklist = {
  id: string;
  equipmentId: string | null;
  equipmentRef: string | null;
  procedureReference: string;
  versionNumber: number;
  status: string;
  items: ExecutionItem[];
  answered: number;
  total: number;
};

export type ExecutionWorkspace = {
  workOrder: {
    id: string;
    reference: string;
    title: string;
    status: string;
    siteId: string;
    siteName: string;
    customerName: string;
    responsibleName: string | null;
    scheduledDate: string | null;
    startedAt: Date | null;
    completedAt: Date | null;
    description: string | null;
  };
  checklists: ExecutionChecklist[];
  stopPoints: Array<{ id: string; label: string; status: string; blocking: boolean }>;
};

export async function getExecutionWorkspace(
  actor: Actor,
  workOrderId: string,
): Promise<ExecutionWorkspace | null> {
  const workOrderScope = await getWorkOrderScopeCondition(actor);
  const workOrderRows = await db
    .select({
      id: workOrders.id,
      reference: workOrders.reference,
      title: workOrders.title,
      status: workOrders.status,
      siteId: workOrders.siteId,
      siteName: sites.name,
      customerName: customers.name,
      responsibleName: users.name,
      scheduledDate: workOrders.scheduledDate,
      startedAt: workOrders.startedAt,
      completedAt: workOrders.completedAt,
      description: workOrders.description,
    })
    .from(workOrders)
    .innerJoin(sites, eq(workOrders.siteId, sites.id))
    .innerJoin(customers, eq(workOrders.customerId, customers.id))
    .leftJoin(users, eq(workOrders.responsibleId, users.id))
    .where(
      and(
        eq(workOrders.id, workOrderId),
        eq(workOrders.organizationId, actor.organizationId),
        workOrderScope,
      ),
    )
    .limit(1);

  const workOrder = workOrderRows[0];
  if (!workOrder) return null;

  const checklistRows = await db
    .select({
      id: checklists.id,
      equipmentId: checklists.equipmentId,
      equipmentRef: equipment.internalRef,
      procedureReference: procedures.reference,
      versionNumber: procedureVersions.versionNumber,
      status: checklists.status,
    })
    .from(checklists)
    .leftJoin(equipment, eq(checklists.equipmentId, equipment.id))
    .innerJoin(procedureVersions, eq(checklists.procedureVersionId, procedureVersions.id))
    .innerJoin(procedures, eq(procedureVersions.procedureId, procedures.id))
    .where(eq(checklists.workOrderId, workOrderId))
    .orderBy(checklists.generatedAt);

  const checklistIds = checklistRows.map((checklist) => checklist.id);
  const itemRows = checklistIds.length
    ? await db
        .select({
          id: checklistItems.id,
          checklistId: checklistItems.checklistId,
          position: checklistItems.position,
          label: checklistItems.label,
          isMandatory: checklistItems.isMandatory,
          requiresMeasurement: checklistItems.requiresMeasurement,
          measurementUnit: checklistItems.measurementUnit,
          requiresPhoto: checklistItems.requiresPhoto,
          requiresSignature: checklistItems.requiresSignature,
          snapshot: checklistItems.snapshot,
          responseId: checklistResponses.id,
          result: checklistResponses.result,
          justification: checklistResponses.justification,
          comment: checklistResponses.comment,
          respondedAt: checklistResponses.respondedAt,
          responderName: users.name,
        })
        .from(checklistItems)
        .leftJoin(checklistResponses, eq(checklistResponses.checklistItemId, checklistItems.id))
        .leftJoin(users, eq(checklistResponses.respondedBy, users.id))
        .where(inArray(checklistItems.checklistId, checklistIds))
        .orderBy(checklistItems.checklistId, checklistItems.position)
    : [];

  const responseIds = itemRows
    .map((item) => item.responseId)
    .filter((id): id is string => Boolean(id));

  const [measurementRows, photoRows, stopPointRows] = await Promise.all([
    db
      .select({
        id: measurements.id,
        checklistResponseId: measurements.checklistResponseId,
        value: measurements.value,
        unit: measurements.unit,
        instrument: measurements.instrument,
        instrumentRef: measurements.instrumentRef,
        result: measurements.result,
        measuredAt: measurements.measuredAt,
        comment: measurements.comment,
      })
      .from(measurements)
      .where(eq(measurements.workOrderId, workOrderId)),
    responseIds.length
      ? db
          .select({
            id: checklistResponseAttachments.id,
            checklistResponseId: checklistResponseAttachments.checklistResponseId,
            attachmentId: attachments.id,
            fileName: attachments.fileName,
            mimeType: attachments.mimeType,
          })
          .from(checklistResponseAttachments)
          .innerJoin(attachments, eq(checklistResponseAttachments.attachmentId, attachments.id))
          .where(inArray(checklistResponseAttachments.checklistResponseId, responseIds))
      : [],
    db
      .select({
        id: stopPoints.id,
        label: stopPoints.label,
        status: stopPoints.status,
        blocking: stopPoints.blocking,
      })
      .from(stopPoints)
      .where(eq(stopPoints.workOrderId, workOrderId)),
  ]);

  const itemsByChecklist = new Map<string, ExecutionItem[]>();
  for (const item of itemRows) {
    const measurementsForItem = measurementRows.filter(
      (measurement) => measurement.checklistResponseId === item.responseId,
    );
    const photosForItem = photoRows.filter(
      (photo) => photo.checklistResponseId === item.responseId,
    );
    const mapped: ExecutionItem = {
      id: item.id,
      position: item.position,
      label: item.label,
      isMandatory: item.isMandatory,
      requiresMeasurement: item.requiresMeasurement,
      measurementUnit: item.measurementUnit,
      requiresPhoto: item.requiresPhoto,
      requiresSignature: item.requiresSignature,
      snapshot: item.snapshot,
      response: item.responseId
        ? {
            id: item.responseId,
            result: item.result,
            justification: item.justification,
            comment: item.comment,
            respondedAt: item.respondedAt,
            responderName: item.responderName,
          }
        : null,
      measurements: measurementsForItem.map((measurement) => ({
        id: measurement.id,
        value: measurement.value,
        unit: measurement.unit,
        instrument: measurement.instrument,
        instrumentRef: measurement.instrumentRef,
        result: measurement.result,
        measuredAt: measurement.measuredAt,
        comment: measurement.comment,
      })),
      photos: photosForItem.map((photo) => ({
        id: photo.id,
        attachmentId: photo.attachmentId,
        fileName: photo.fileName,
        mimeType: photo.mimeType,
      })),
    };
    const list = itemsByChecklist.get(item.checklistId) ?? [];
    list.push(mapped);
    itemsByChecklist.set(item.checklistId, list);
  }

  const checklistsWithItems: ExecutionChecklist[] = checklistRows.map((checklist) => {
    const items = itemsByChecklist.get(checklist.id) ?? [];
    return {
      ...checklist,
      items,
      total: items.length,
      answered: items.filter((item) => item.response?.result).length,
    };
  });

  return {
    workOrder,
    checklists: checklistsWithItems,
    stopPoints: stopPointRows,
  };
}

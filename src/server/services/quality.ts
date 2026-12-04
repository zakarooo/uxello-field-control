import { and, desc, eq, inArray, sql, type SQL } from "drizzle-orm";
import { db } from "@/db";
import {
  anomalies,
  anomalyAttachments,
  anomalySeverityRules,
  attachments,
  authorizations,
  checklistItems,
  checklistResponses,
  correctiveActionAttachments,
  correctiveActions,
  customers,
  equipment,
  equipmentCategories,
  sites,
  stopPoints,
  users,
  workOrderEquipment,
  workOrders,
} from "@/db/schema";
import type { Actor } from "@/server/auth/actor";
import { getVisibleSiteIds, siteScopeCondition } from "@/server/auth/scope";

export type AnomalyDetail = {
  anomaly: {
    id: string;
    reference: string;
    title: string;
    description: string | null;
    severity: string;
    priority: string;
    status: string;
    detectedAt: Date;
    dueDate: string | null;
    resolvedAt: Date | null;
    resolutionEvidence: string | null;
    resolutionValidatedByName: string | null;
    equipmentId: string;
    equipmentRef: string;
    categoryName: string;
    siteId: string;
    siteName: string;
    customerName: string;
    workOrderId: string | null;
    workOrderReference: string | null;
    workOrderTitle: string | null;
    checklistResponseId: string | null;
    controlItemId: string | null;
    controlLabel: string | null;
    controlResult: string | null;
    detectedByName: string | null;
    responsibleName: string | null;
  };
  correctiveActions: Array<{
    id: string;
    description: string;
    dueDate: string | null;
    status: string;
    ownerName: string | null;
    completedAt: Date | null;
    verifiedAt: Date | null;
    attachments: Array<{ id: string; attachmentId: string; fileName: string; mimeType: string }>;
  }>;
  attachments: Array<{ id: string; attachmentId: string; fileName: string; mimeType: string }>;
};

export async function getAnomalyDetail(
  actor: Actor,
  anomalyId: string,
): Promise<AnomalyDetail | null> {
  const scope = await getVisibleSiteIds(actor);
  const rows = await db
    .select({
      id: anomalies.id,
      reference: anomalies.reference,
      title: anomalies.title,
      description: anomalies.description,
      severity: anomalies.severity,
      priority: anomalies.priority,
      status: anomalies.status,
      detectedAt: anomalies.detectedAt,
      dueDate: anomalies.dueDate,
      resolvedAt: anomalies.resolvedAt,
      resolutionEvidence: anomalies.resolutionEvidence,
      resolutionValidatedByName: sql<string | null>`(select u.name from users u where u.id = ${anomalies.resolutionValidatedBy})`,
      equipmentId: equipment.id,
      equipmentRef: equipment.internalRef,
      categoryName: equipmentCategories.name,
      siteId: sites.id,
      siteName: sites.name,
      customerName: customers.name,
      workOrderId: workOrders.id,
      workOrderReference: workOrders.reference,
      workOrderTitle: workOrders.title,
      checklistResponseId: anomalies.checklistResponseId,
      controlItemId: checklistItems.id,
      controlLabel: checklistItems.label,
      controlResult: checklistResponses.result,
      detectedByName: sql<string | null>`(select u.name from users u where u.id = ${anomalies.detectedBy})`,
      responsibleName: sql<string | null>`(select u.name from users u where u.id = ${anomalies.responsibleId})`,
    })
    .from(anomalies)
    .innerJoin(equipment, eq(anomalies.equipmentId, equipment.id))
    .innerJoin(equipmentCategories, eq(equipment.categoryId, equipmentCategories.id))
    .innerJoin(sites, eq(equipment.siteId, sites.id))
    .innerJoin(customers, eq(sites.customerId, customers.id))
    .leftJoin(workOrders, eq(anomalies.workOrderId, workOrders.id))
    .leftJoin(checklistResponses, eq(anomalies.checklistResponseId, checklistResponses.id))
    .leftJoin(checklistItems, eq(checklistResponses.checklistItemId, checklistItems.id))
    .where(and(eq(anomalies.id, anomalyId), eq(anomalies.organizationId, actor.organizationId)))
    .limit(1);

  const anomaly = rows[0];
  if (!anomaly) return null;
  if (!scope.all && !scope.ids.includes(anomaly.siteId)) return null;

  const actionRows = await db
    .select({
      id: correctiveActions.id,
      description: correctiveActions.description,
      dueDate: correctiveActions.dueDate,
      status: correctiveActions.status,
      ownerName: users.name,
      completedAt: correctiveActions.completedAt,
      verifiedAt: correctiveActions.verifiedAt,
    })
    .from(correctiveActions)
    .leftJoin(users, eq(correctiveActions.ownerId, users.id))
    .where(eq(correctiveActions.anomalyId, anomalyId))
    .orderBy(desc(correctiveActions.createdAt));

  const [attachmentRows, actionAttachmentRows] = await Promise.all([
    db
      .select({
        id: anomalyAttachments.id,
        attachmentId: attachments.id,
        fileName: attachments.fileName,
        mimeType: attachments.mimeType,
      })
      .from(anomalyAttachments)
      .innerJoin(attachments, eq(anomalyAttachments.attachmentId, attachments.id))
      .where(eq(anomalyAttachments.anomalyId, anomalyId))
      .orderBy(desc(attachments.createdAt)),
    actionRows.length
      ? db
          .select({
            id: correctiveActionAttachments.id,
            correctiveActionId: correctiveActionAttachments.correctiveActionId,
            attachmentId: attachments.id,
            fileName: attachments.fileName,
            mimeType: attachments.mimeType,
          })
          .from(correctiveActionAttachments)
          .innerJoin(attachments, eq(correctiveActionAttachments.attachmentId, attachments.id))
          .where(
            inArray(
              correctiveActionAttachments.correctiveActionId,
              actionRows.map((action) => action.id),
            ),
          )
      : [],
  ]);

  return {
    anomaly,
    correctiveActions: actionRows.map((action) => ({
      ...action,
      attachments: actionAttachmentRows.filter(
        (attachment) => attachment.correctiveActionId === action.id,
      ),
    })),
    attachments: attachmentRows,
  };
}

export type AuthorizationListRow = {
  id: string;
  operationType: string;
  status: string;
  justification: string;
  compensatingMeasures: string | null;
  startsAt: Date | null;
  endsAt: Date | null;
  approvedAt: Date | null;
  restoredAt: Date | null;
  restorationProof: string | null;
  workOrderId: string;
  workOrderReference: string;
  workOrderTitle: string;
  siteName: string;
  equipmentRef: string | null;
  requestedByName: string | null;
  authorizedByName: string | null;
};

export async function getAuthorizationList(actor: Actor): Promise<AuthorizationListRow[]> {
  const scope = await getVisibleSiteIds(actor);
  return db
    .select({
      id: authorizations.id,
      operationType: authorizations.operationType,
      status: authorizations.status,
      justification: authorizations.justification,
      compensatingMeasures: authorizations.compensatingMeasures,
      startsAt: authorizations.startsAt,
      endsAt: authorizations.endsAt,
      approvedAt: authorizations.approvedAt,
      restoredAt: authorizations.restoredAt,
      restorationProof: authorizations.restorationProof,
      workOrderId: workOrders.id,
      workOrderReference: workOrders.reference,
      workOrderTitle: workOrders.title,
      siteName: sites.name,
      equipmentRef: equipment.internalRef,
      requestedByName: sql<string | null>`(select u.name from users u where u.id = ${authorizations.requestedBy})`,
      authorizedByName: sql<string | null>`(select u.name from users u where u.id = ${authorizations.authorizedBy})`,
    })
    .from(authorizations)
    .innerJoin(workOrders, eq(authorizations.workOrderId, workOrders.id))
    .innerJoin(sites, eq(workOrders.siteId, sites.id))
    .leftJoin(equipment, eq(authorizations.equipmentId, equipment.id))
    .where(
      and(
        eq(authorizations.organizationId, actor.organizationId),
        siteScopeCondition(scope, workOrders.siteId),
      ),
    )
    .orderBy(desc(authorizations.createdAt));
}

export type WorkOrderAuthorizationRow = AuthorizationListRow;

export async function getWorkOrderAuthorizations(
  actor: Actor,
  workOrderId: string,
): Promise<WorkOrderAuthorizationRow[]> {
  const scope = await getVisibleSiteIds(actor);
  return db
    .select({
      id: authorizations.id,
      operationType: authorizations.operationType,
      status: authorizations.status,
      justification: authorizations.justification,
      compensatingMeasures: authorizations.compensatingMeasures,
      startsAt: authorizations.startsAt,
      endsAt: authorizations.endsAt,
      approvedAt: authorizations.approvedAt,
      restoredAt: authorizations.restoredAt,
      restorationProof: authorizations.restorationProof,
      workOrderId: workOrders.id,
      workOrderReference: workOrders.reference,
      workOrderTitle: workOrders.title,
      siteName: sites.name,
      equipmentRef: equipment.internalRef,
      requestedByName: sql<string | null>`(select u.name from users u where u.id = ${authorizations.requestedBy})`,
      authorizedByName: sql<string | null>`(select u.name from users u where u.id = ${authorizations.authorizedBy})`,
    })
    .from(authorizations)
    .innerJoin(workOrders, eq(authorizations.workOrderId, workOrders.id))
    .innerJoin(sites, eq(workOrders.siteId, sites.id))
    .leftJoin(equipment, eq(authorizations.equipmentId, equipment.id))
    .where(
      and(
        eq(authorizations.workOrderId, workOrderId),
        eq(authorizations.organizationId, actor.organizationId),
        siteScopeCondition(scope, workOrders.siteId),
      ),
    )
    .orderBy(desc(authorizations.createdAt));
}

export type WorkOrderOption = {
  id: string;
  reference: string;
  title: string;
  siteName: string;
  customerName: string;
};

export async function getWorkOrderOptions(actor: Actor): Promise<WorkOrderOption[]> {
  const scope = await getVisibleSiteIds(actor);
  const conditions: Array<SQL | undefined> = [
    eq(workOrders.organizationId, actor.organizationId),
    siteScopeCondition(scope, workOrders.siteId),
  ];
  return db
    .select({
      id: workOrders.id,
      reference: workOrders.reference,
      title: workOrders.title,
      siteName: sites.name,
      customerName: customers.name,
    })
    .from(workOrders)
    .innerJoin(sites, eq(workOrders.siteId, sites.id))
    .innerJoin(customers, eq(sites.customerId, customers.id))
    .where(and(...conditions.filter((condition): condition is SQL => Boolean(condition))))
    .orderBy(desc(workOrders.scheduledDate))
    .limit(200);
}

export async function getWorkOrderEquipmentOptions(actor: Actor, workOrderId: string) {
  const scope = await getVisibleSiteIds(actor);
  return db
    .select({
      id: equipment.id,
      internalRef: equipment.internalRef,
      categoryName: equipmentCategories.name,
    })
    .from(workOrderEquipment)
    .innerJoin(equipment, eq(workOrderEquipment.equipmentId, equipment.id))
    .innerJoin(workOrders, eq(workOrderEquipment.workOrderId, workOrders.id))
    .innerJoin(equipmentCategories, eq(equipment.categoryId, equipmentCategories.id))
    .where(
      and(
        eq(workOrderEquipment.workOrderId, workOrderId),
        eq(workOrders.organizationId, actor.organizationId),
        siteScopeCondition(scope, workOrders.siteId),
      ),
    )
    .orderBy(equipment.internalRef);
}

export async function getAuthorizationEquipmentOptions(actor: Actor, workOrderId: string) {
  return getWorkOrderEquipmentOptions(actor, workOrderId);
}

export async function getStopPointsForWorkOrder(actor: Actor, workOrderId: string) {
  const scope = await getVisibleSiteIds(actor);
  return db
    .select({
      id: stopPoints.id,
      label: stopPoints.label,
      status: stopPoints.status,
      blocking: stopPoints.blocking,
      releasedAt: stopPoints.releasedAt,
      proof: stopPoints.proof,
      releasedByName: sql<string | null>`(select u.name from users u where u.id = ${stopPoints.releasedBy})`,
    })
    .from(stopPoints)
    .innerJoin(workOrders, eq(stopPoints.workOrderId, workOrders.id))
    .where(
      and(
        eq(stopPoints.workOrderId, workOrderId),
        eq(workOrders.organizationId, actor.organizationId),
        siteScopeCondition(scope, workOrders.siteId),
      ),
    )
    .orderBy(desc(stopPoints.createdAt));
}

export async function getAnomalyCountsForWorkOrder(actor: Actor, workOrderId: string) {
  const scope = await getVisibleSiteIds(actor);
  const rows = await db
    .select({ id: anomalies.id })
    .from(anomalies)
    .innerJoin(equipment, eq(anomalies.equipmentId, equipment.id))
    .where(
      and(
        eq(anomalies.workOrderId, workOrderId),
        eq(anomalies.organizationId, actor.organizationId),
        siteScopeCondition(scope, equipment.siteId),
      ),
    );
  return rows.length;
}

export async function getAnomalySuggestion(actor: Actor, equipmentId: string) {
  const equipmentRow = await db
    .select({ categoryId: equipment.categoryId })
    .from(equipment)
    .where(
      and(eq(equipment.id, equipmentId), eq(equipment.organizationId, actor.organizationId)),
    )
    .limit(1);

  if (!equipmentRow[0]) {
    return { severity: "medium" as const, priority: "medium" as const, ruleLabel: null };
  }

  const rules = await db
    .select({
      id: anomalySeverityRules.id,
      equipmentCategoryId: anomalySeverityRules.equipmentCategoryId,
      label: anomalySeverityRules.label,
      severity: anomalySeverityRules.severity,
      priority: anomalySeverityRules.priority,
    })
    .from(anomalySeverityRules)
    .where(
      and(
        eq(anomalySeverityRules.organizationId, actor.organizationId),
        eq(anomalySeverityRules.isActive, true),
      ),
    );

  const exact = rules.find((rule) => rule.equipmentCategoryId === equipmentRow[0].categoryId);
  const global = rules.find((rule) => rule.equipmentCategoryId === null);
  const rule = exact ?? global;

  return {
    severity: rule?.severity ?? ("medium" as const),
    priority: rule?.priority ?? ("medium" as const),
    ruleLabel: rule?.label ?? null,
  };
}

export async function getAnomalySeverityRules(actor: Actor) {
  return db
    .select({
      id: anomalySeverityRules.id,
      label: anomalySeverityRules.label,
      equipmentCategoryId: anomalySeverityRules.equipmentCategoryId,
      categoryName: equipmentCategories.name,
      severity: anomalySeverityRules.severity,
      priority: anomalySeverityRules.priority,
      isActive: anomalySeverityRules.isActive,
    })
    .from(anomalySeverityRules)
    .leftJoin(equipmentCategories, eq(anomalySeverityRules.equipmentCategoryId, equipmentCategories.id))
    .where(eq(anomalySeverityRules.organizationId, actor.organizationId))
    .orderBy(desc(anomalySeverityRules.createdAt));
}

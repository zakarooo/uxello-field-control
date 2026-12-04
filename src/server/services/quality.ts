import { and, desc, eq, sql, type SQL } from "drizzle-orm";
import { db } from "@/db";
import {
  anomalies,
  authorizations,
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
  }>;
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
      detectedByName: sql<string | null>`(select u.name from users u where u.id = ${anomalies.detectedBy})`,
      responsibleName: sql<string | null>`(select u.name from users u where u.id = ${anomalies.responsibleId})`,
    })
    .from(anomalies)
    .innerJoin(equipment, eq(anomalies.equipmentId, equipment.id))
    .innerJoin(equipmentCategories, eq(equipment.categoryId, equipmentCategories.id))
    .innerJoin(sites, eq(equipment.siteId, sites.id))
    .innerJoin(customers, eq(sites.customerId, customers.id))
    .leftJoin(workOrders, eq(anomalies.workOrderId, workOrders.id))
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

  return { anomaly, correctiveActions: actionRows };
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

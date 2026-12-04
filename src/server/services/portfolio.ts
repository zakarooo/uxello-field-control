import { and, desc, eq, ilike, inArray, or, sql, type SQL } from "drizzle-orm";
import { db } from "@/db";
import {
  anomalies,
  auditLogs,
  businessUnits,
  checklists,
  customers,
  equipment,
  equipmentCategories,
  memberships,
  membershipRoles,
  procedureVersions,
  procedures,
  roles,
  sites,
  stopPoints,
  users,
  validations,
  workOrderAssignments,
  workOrderEquipment,
  workOrders,
} from "@/db/schema";
import type { ListFilters } from "@/lib/filters";
import { getVisibleSiteIds, getWorkOrderScopeCondition, siteScopeCondition } from "@/server/auth/scope";
import type { Actor } from "@/server/auth/actor";

const workOrderStatuses = new Set([
  "draft",
  "planned",
  "assigned",
  "in_progress",
  "pending_validation",
  "validated",
  "closed",
  "cancelled",
]);

const workOrderTypes = new Set([
  "preventive",
  "corrective",
  "troubleshooting",
  "works",
  "periodic_inspection",
  "commissioning",
]);

const equipmentStatuses = new Set([
  "in_service",
  "degraded",
  "out_of_service",
  "decommissioned",
]);

const anomalyStatuses = new Set([
  "open",
  "acknowledged",
  "action_planned",
  "in_progress",
  "resolved",
  "validated",
  "closed",
]);

const anomalySeverities = new Set(["low", "medium", "high", "critical"]);

export type SiteOverviewRow = {
  id: string;
  name: string;
  code: string;
  city: string | null;
  customerId: string;
  customerName: string;
  businessUnitName: string | null;
  equipmentCount: number;
  openAnomalies: number;
  lastIntervention: string | null;
};

export async function getClientsOverview(
  actor: Actor,
  filters: ListFilters,
): Promise<SiteOverviewRow[]> {
  const scope = await getVisibleSiteIds(actor);
  const conditions: Array<SQL | undefined> = [
    eq(sites.organizationId, actor.organizationId),
    siteScopeCondition(scope, sites.id),
  ];

  if (filters.q) {
    const pattern = `%${filters.q}%`;
    conditions.push(
      or(
        ilike(customers.name, pattern),
        ilike(sites.name, pattern),
        ilike(sites.code, pattern),
        ilike(sites.city, pattern),
      ),
    );
  }

  return db
    .select({
      id: sites.id,
      name: sites.name,
      code: sites.code,
      city: sites.city,
      customerId: customers.id,
      customerName: customers.name,
      businessUnitName: businessUnits.name,
      equipmentCount: sql<number>`(select count(*)::int from equipment e where e.site_id = ${sites.id} and e.archived_at is null)`,
      openAnomalies: sql<number>`(select count(*)::int from anomalies a inner join equipment e on e.id = a.equipment_id where e.site_id = ${sites.id} and a.status in ('open', 'acknowledged', 'action_planned', 'in_progress'))`,
      lastIntervention: sql<string | null>`(select max(w.scheduled_date)::text from work_orders w where w.site_id = ${sites.id} and w.status <> 'cancelled')`,
    })
    .from(sites)
    .innerJoin(customers, eq(sites.customerId, customers.id))
    .leftJoin(businessUnits, eq(sites.businessUnitId, businessUnits.id))
    .where(and(...conditions.filter((condition): condition is SQL => Boolean(condition))))
    .orderBy(customers.name, sites.name);
}

export type SiteOption = {
  id: string;
  name: string;
  customerName: string;
};

export async function getSiteOptions(actor: Actor): Promise<SiteOption[]> {
  const scope = await getVisibleSiteIds(actor);
  const conditions: Array<SQL | undefined> = [eq(sites.organizationId, actor.organizationId)];
  if (!scope.all) {
    if (scope.ids.length === 0) return [];
    conditions.push(inArray(sites.id, scope.ids));
  }

  return db
    .select({ id: sites.id, name: sites.name, customerName: customers.name })
    .from(sites)
    .innerJoin(customers, eq(sites.customerId, customers.id))
    .where(and(...conditions.filter((condition): condition is SQL => Boolean(condition))))
    .orderBy(customers.name, sites.name);
}

export async function getEquipmentCategoryOptions(): Promise<
  Array<{ id: string; code: string; name: string }>
> {
  return db
    .select({ id: equipmentCategories.id, code: equipmentCategories.code, name: equipmentCategories.name })
    .from(equipmentCategories)
    .orderBy(equipmentCategories.family, equipmentCategories.name);
}

export type EquipmentListRow = {
  id: string;
  internalRef: string;
  serialNumber: string | null;
  brand: string | null;
  model: string | null;
  status: string;
  categoryName: string;
  categoryFamily: string;
  siteName: string;
  customerName: string;
  installedAt: string | null;
};

export async function getEquipmentList(
  actor: Actor,
  filters: ListFilters,
): Promise<EquipmentListRow[]> {
  const scope = await getVisibleSiteIds(actor);
  const conditions: Array<SQL | undefined> = [
    eq(equipment.organizationId, actor.organizationId),
    siteScopeCondition(scope, equipment.siteId),
  ];

  if (filters.q) {
    const pattern = `%${filters.q}%`;
    conditions.push(
      or(
        ilike(equipment.internalRef, pattern),
        ilike(equipment.serialNumber, pattern),
        ilike(equipment.brand, pattern),
        ilike(equipment.model, pattern),
        ilike(equipment.locationNote, pattern),
      ),
    );
  }
  if (filters.siteId) conditions.push(eq(equipment.siteId, filters.siteId));
  if (filters.category) conditions.push(eq(equipmentCategories.code, filters.category));
  if (filters.status && equipmentStatuses.has(filters.status)) {
    conditions.push(sql`${equipment.status} = ${filters.status}`);
  }

  return db
    .select({
      id: equipment.id,
      internalRef: equipment.internalRef,
      serialNumber: equipment.serialNumber,
      brand: equipment.brand,
      model: equipment.model,
      status: equipment.status,
      categoryName: equipmentCategories.name,
      categoryFamily: equipmentCategories.family,
      siteName: sites.name,
      customerName: customers.name,
      installedAt: equipment.installedAt,
    })
    .from(equipment)
    .innerJoin(equipmentCategories, eq(equipment.categoryId, equipmentCategories.id))
    .innerJoin(sites, eq(equipment.siteId, sites.id))
    .innerJoin(customers, eq(sites.customerId, customers.id))
    .where(and(...conditions.filter((condition): condition is SQL => Boolean(condition))))
    .orderBy(customers.name, sites.name, equipment.internalRef)
    .limit(200);
}

export type WorkOrderListRow = {
  id: string;
  reference: string;
  title: string;
  type: string;
  status: string;
  priority: string;
  scheduledDate: string | null;
  customerName: string;
  siteName: string;
  responsibleName: string | null;
};

export async function getWorkOrdersList(
  actor: Actor,
  filters: ListFilters,
): Promise<WorkOrderListRow[]> {
  const workOrderScope = await getWorkOrderScopeCondition(actor);
  const conditions: Array<SQL | undefined> = [
    eq(workOrders.organizationId, actor.organizationId),
    workOrderScope,
  ];

  if (filters.q) {
    const pattern = `%${filters.q}%`;
    conditions.push(
      or(
        ilike(workOrders.reference, pattern),
        ilike(workOrders.title, pattern),
        ilike(customers.name, pattern),
        ilike(sites.name, pattern),
      ),
    );
  }
  if (filters.siteId) conditions.push(eq(workOrders.siteId, filters.siteId));
  if (filters.status && workOrderStatuses.has(filters.status)) {
    conditions.push(sql`${workOrders.status} = ${filters.status}`);
  }
  if (filters.type && workOrderTypes.has(filters.type)) {
    conditions.push(sql`${workOrders.type} = ${filters.type}`);
  }

  return db
    .select({
      id: workOrders.id,
      reference: workOrders.reference,
      title: workOrders.title,
      type: workOrders.type,
      status: workOrders.status,
      priority: workOrders.priority,
      scheduledDate: workOrders.scheduledDate,
      customerName: customers.name,
      siteName: sites.name,
      responsibleName: users.name,
    })
    .from(workOrders)
    .innerJoin(customers, eq(workOrders.customerId, customers.id))
    .innerJoin(sites, eq(workOrders.siteId, sites.id))
    .leftJoin(users, eq(workOrders.responsibleId, users.id))
    .where(and(...conditions.filter((condition): condition is SQL => Boolean(condition))))
    .orderBy(desc(workOrders.scheduledDate), desc(workOrders.updatedAt))
    .limit(100);
}

export type WorkOrderDetail = {
  workOrder: {
    id: string;
    reference: string;
    title: string;
    description: string | null;
    type: string;
    status: string;
    priority: string;
    scheduledDate: string | null;
    startedAt: Date | null;
    completedAt: Date | null;
    validatedAt: Date | null;
    closedAt: Date | null;
    updatedAt: Date;
    customerName: string;
    siteName: string;
    siteId: string;
    businessUnitName: string | null;
    responsibleId: string | null;
    responsibleName: string | null;
    procedureReference: string | null;
    procedureTitle: string | null;
    procedureVersion: number | null;
  };
  equipment: Array<{
    id: string;
    internalRef: string;
    categoryName: string;
    locationNote: string | null;
    status: string;
  }>;
  assignments: Array<{ userId: string; name: string; roleOnJob: string }>;
  anomalies: Array<{
    id: string;
    reference: string;
    title: string;
    severity: string;
    status: string;
    dueDate: string | null;
  }>;
  validations: Array<{
    id: string;
    level: string;
    decision: string;
    validatorName: string | null;
    decidedAt: Date | null;
  }>;
  stopPoints: Array<{
    id: string;
    label: string;
    status: string;
    blocking: boolean;
  }>;
  checklists: Array<{
    id: string;
    equipmentRef: string | null;
    procedureReference: string;
    versionNumber: number;
    status: string;
    totalItems: number;
    answeredItems: number;
  }>;
};

export async function getWorkOrderDetail(
  actor: Actor,
  workOrderId: string,
): Promise<WorkOrderDetail | null> {
  const workOrderScope = await getWorkOrderScopeCondition(actor);
  const rows = await db
    .select({
      id: workOrders.id,
      reference: workOrders.reference,
      title: workOrders.title,
      description: workOrders.description,
      type: workOrders.type,
      status: workOrders.status,
      priority: workOrders.priority,
      scheduledDate: workOrders.scheduledDate,
      startedAt: workOrders.startedAt,
      completedAt: workOrders.completedAt,
      validatedAt: workOrders.validatedAt,
      closedAt: workOrders.closedAt,
      updatedAt: workOrders.updatedAt,
      siteId: workOrders.siteId,
      customerName: customers.name,
      siteName: sites.name,
      businessUnitName: businessUnits.name,
      responsibleId: workOrders.responsibleId,
      responsibleName: users.name,
      procedureReference: procedures.reference,
      procedureTitle: procedures.title,
      procedureVersion: procedureVersions.versionNumber,
    })
    .from(workOrders)
    .innerJoin(customers, eq(workOrders.customerId, customers.id))
    .innerJoin(sites, eq(workOrders.siteId, sites.id))
    .leftJoin(businessUnits, eq(workOrders.businessUnitId, businessUnits.id))
    .leftJoin(users, eq(workOrders.responsibleId, users.id))
    .leftJoin(procedureVersions, eq(workOrders.procedureVersionId, procedureVersions.id))
    .leftJoin(procedures, eq(procedureVersions.procedureId, procedures.id))
    .where(
      and(
        eq(workOrders.id, workOrderId),
        eq(workOrders.organizationId, actor.organizationId),
        workOrderScope,
      ),
    )
    .limit(1);

  const row = rows[0];
  if (!row) return null;

  const [equipmentRows, assignmentRows, anomalyRows, validationRows, stopPointRows, checklistRows] =
    await Promise.all([
      db
        .select({
          id: equipment.id,
          internalRef: equipment.internalRef,
          categoryName: equipmentCategories.name,
          locationNote: equipment.locationNote,
          status: equipment.status,
        })
        .from(workOrderEquipment)
        .innerJoin(equipment, eq(workOrderEquipment.equipmentId, equipment.id))
        .innerJoin(equipmentCategories, eq(equipment.categoryId, equipmentCategories.id))
        .where(eq(workOrderEquipment.workOrderId, workOrderId))
        .orderBy(equipment.internalRef),
      db
        .select({ userId: users.id, name: users.name, roleOnJob: workOrderAssignments.roleOnJob })
        .from(workOrderAssignments)
        .innerJoin(users, eq(workOrderAssignments.userId, users.id))
        .where(eq(workOrderAssignments.workOrderId, workOrderId))
        .orderBy(users.name),
      db
        .select({
          id: anomalies.id,
          reference: anomalies.reference,
          title: anomalies.title,
          severity: anomalies.severity,
          status: anomalies.status,
          dueDate: anomalies.dueDate,
        })
        .from(anomalies)
        .where(eq(anomalies.workOrderId, workOrderId))
        .orderBy(desc(anomalies.severity), desc(anomalies.detectedAt)),
      db
        .select({
          id: validations.id,
          level: validations.level,
          decision: validations.decision,
          validatorName: users.name,
          decidedAt: validations.decidedAt,
        })
        .from(validations)
        .leftJoin(users, eq(validations.validatorId, users.id))
        .where(eq(validations.workOrderId, workOrderId))
        .orderBy(validations.createdAt),
      db
        .select({
          id: stopPoints.id,
          label: stopPoints.label,
          status: stopPoints.status,
          blocking: stopPoints.blocking,
        })
        .from(stopPoints)
        .where(eq(stopPoints.workOrderId, workOrderId))
        .orderBy(stopPoints.createdAt),
      db
        .select({
          id: checklists.id,
          equipmentRef: equipment.internalRef,
          procedureReference: procedures.reference,
          versionNumber: procedureVersions.versionNumber,
          status: checklists.status,
          totalItems: sql<number>`(select count(*)::int from checklist_items ci where ci.checklist_id = ${checklists.id})`,
          answeredItems: sql<number>`(select count(*)::int from checklist_items ci inner join checklist_responses cr on cr.checklist_item_id = ci.id where ci.checklist_id = ${checklists.id} and cr.result is not null)`,
        })
        .from(checklists)
        .leftJoin(equipment, eq(checklists.equipmentId, equipment.id))
        .innerJoin(procedureVersions, eq(checklists.procedureVersionId, procedureVersions.id))
        .innerJoin(procedures, eq(procedureVersions.procedureId, procedures.id))
        .where(eq(checklists.workOrderId, workOrderId))
        .orderBy(checklists.generatedAt),
    ]);

  return {
    workOrder: {
      id: row.id,
      reference: row.reference,
      title: row.title,
      description: row.description,
      type: row.type,
      status: row.status,
      priority: row.priority,
      scheduledDate: row.scheduledDate,
      startedAt: row.startedAt,
      completedAt: row.completedAt,
      validatedAt: row.validatedAt,
      closedAt: row.closedAt,
      updatedAt: row.updatedAt,
      customerName: row.customerName,
      siteName: row.siteName,
      siteId: row.siteId,
      businessUnitName: row.businessUnitName,
      responsibleId: row.responsibleId,
      responsibleName: row.responsibleName,
      procedureReference: row.procedureReference,
      procedureTitle: row.procedureTitle,
      procedureVersion: row.procedureVersion,
    },
    equipment: equipmentRows,
    assignments: assignmentRows,
    anomalies: anomalyRows,
    validations: validationRows,
    stopPoints: stopPointRows,
    checklists: checklistRows,
  };
}

export type AnomalyListRow = {
  id: string;
  reference: string;
  title: string;
  severity: string;
  status: string;
  detectedAt: Date;
  dueDate: string | null;
  equipmentRef: string;
  equipmentId: string;
  siteName: string;
  customerName: string;
};

export async function getAnomalyList(
  actor: Actor,
  filters: ListFilters,
): Promise<AnomalyListRow[]> {
  const scope = await getVisibleSiteIds(actor);
  const conditions: Array<SQL | undefined> = [
    eq(anomalies.organizationId, actor.organizationId),
    siteScopeCondition(scope, equipment.siteId),
  ];

  if (filters.q) {
    const pattern = `%${filters.q}%`;
    conditions.push(
      or(
        ilike(anomalies.reference, pattern),
        ilike(anomalies.title, pattern),
        ilike(equipment.internalRef, pattern),
        ilike(sites.name, pattern),
      ),
    );
  }
  if (filters.siteId) conditions.push(eq(equipment.siteId, filters.siteId));
  if (filters.status && anomalyStatuses.has(filters.status)) {
    conditions.push(sql`${anomalies.status} = ${filters.status}`);
  }
  if (filters.severity && anomalySeverities.has(filters.severity)) {
    conditions.push(sql`${anomalies.severity} = ${filters.severity}`);
  }

  return db
    .select({
      id: anomalies.id,
      reference: anomalies.reference,
      title: anomalies.title,
      severity: anomalies.severity,
      status: anomalies.status,
      detectedAt: anomalies.detectedAt,
      dueDate: anomalies.dueDate,
      equipmentRef: equipment.internalRef,
      equipmentId: equipment.id,
      siteName: sites.name,
      customerName: customers.name,
    })
    .from(anomalies)
    .innerJoin(equipment, eq(anomalies.equipmentId, equipment.id))
    .innerJoin(sites, eq(equipment.siteId, sites.id))
    .innerJoin(customers, eq(sites.customerId, customers.id))
    .where(and(...conditions.filter((condition): condition is SQL => Boolean(condition))))
    .orderBy(desc(anomalies.severity), desc(anomalies.detectedAt))
    .limit(200);
}

export type ProcedureListRow = {
  id: string;
  reference: string;
  title: string;
  status: string;
  interventionType: string;
  categoryName: string | null;
  versionNumber: number | null;
  applicationDate: string | null;
  updatedAt: Date;
};

export async function getProceduresList(
  actor: Actor,
  filters: ListFilters,
): Promise<ProcedureListRow[]> {
  const conditions: Array<SQL | undefined> = [
    eq(procedures.organizationId, actor.organizationId),
  ];
  if (filters.q) {
    const pattern = `%${filters.q}%`;
    conditions.push(or(ilike(procedures.reference, pattern), ilike(procedures.title, pattern)));
  }

  const rows = await db
    .select({
      id: procedures.id,
      reference: procedures.reference,
      title: procedures.title,
      status: procedures.status,
      interventionType: procedures.interventionType,
      categoryName: equipmentCategories.name,
      updatedAt: procedures.updatedAt,
    })
    .from(procedures)
    .leftJoin(equipmentCategories, eq(procedures.equipmentCategoryId, equipmentCategories.id))
    .where(and(...conditions.filter((condition): condition is SQL => Boolean(condition))))
    .orderBy(procedures.reference);

  if (rows.length === 0) return [];

  const versionRows = await db
    .select({
      procedureId: procedureVersions.procedureId,
      versionNumber: procedureVersions.versionNumber,
      applicationDate: procedureVersions.applicationDate,
      status: procedureVersions.status,
    })
    .from(procedureVersions)
    .where(
      and(
        inArray(
          procedureVersions.procedureId,
          rows.map((row) => row.id),
        ),
        eq(procedureVersions.status, "published"),
      ),
    );

  const latestVersion = new Map<string, (typeof versionRows)[number]>();
  for (const version of versionRows) {
    const current = latestVersion.get(version.procedureId);
    if (!current || version.versionNumber > current.versionNumber) {
      latestVersion.set(version.procedureId, version);
    }
  }

  return rows.map((row) => {
    const version = latestVersion.get(row.id);
    return {
      ...row,
      versionNumber: version?.versionNumber ?? null,
      applicationDate: version?.applicationDate ?? null,
    };
  });
}

export type AdminOverview = {
  users: Array<{
    id: string;
    name: string;
    email: string;
    jobTitle: string | null;
    status: string;
    roles: string;
    businessUnits: string;
  }>;
  roles: Array<{
    id: string;
    code: string;
    name: string;
    description: string | null;
    level: number;
    permissionCount: number;
    userCount: number;
  }>;
  audit: Array<{
    id: string;
    action: string;
    entityType: string;
    entityId: string | null;
    actorName: string | null;
    createdAt: Date;
  }>;
};

export async function getAdminOverview(actor: Actor): Promise<AdminOverview> {
  const [userRows, roleRows, auditRows] = await Promise.all([
    db
      .select({
        id: users.id,
        name: users.name,
        email: users.email,
        jobTitle: users.jobTitle,
        status: users.status,
        roles: sql<string>`coalesce(string_agg(distinct ${roles.name}, ', '), 'Aucun rôle')`,
        businessUnits: sql<string>`coalesce(string_agg(distinct ${businessUnits.name}, ', '), '—')`,
      })
      .from(users)
      .innerJoin(memberships, eq(memberships.userId, users.id))
      .leftJoin(membershipRoles, eq(membershipRoles.membershipId, memberships.id))
      .leftJoin(roles, eq(membershipRoles.roleId, roles.id))
      .leftJoin(businessUnits, eq(memberships.businessUnitId, businessUnits.id))
      .where(and(eq(memberships.organizationId, actor.organizationId), eq(memberships.isActive, true)))
      .groupBy(users.id, users.name, users.email, users.jobTitle, users.status)
      .orderBy(users.name),
    db
      .select({
        id: roles.id,
        code: roles.code,
        name: roles.name,
        description: roles.description,
        level: roles.level,
        permissionCount: sql<number>`(select count(*)::int from role_permissions rp where rp.role_id = ${roles.id})`,
        userCount: sql<number>`(select count(distinct m.user_id)::int from membership_roles mr inner join memberships m on m.id = mr.membership_id where mr.role_id = ${roles.id} and m.organization_id = ${actor.organizationId})`,
      })
      .from(roles)
      .orderBy(desc(roles.level)),
    db
      .select({
        id: auditLogs.id,
        action: auditLogs.action,
        entityType: auditLogs.entityType,
        entityId: auditLogs.entityId,
        actorName: users.name,
        createdAt: auditLogs.createdAt,
      })
      .from(auditLogs)
      .leftJoin(users, eq(auditLogs.actorId, users.id))
      .where(eq(auditLogs.organizationId, actor.organizationId))
      .orderBy(desc(auditLogs.createdAt))
      .limit(20),
  ]);

  return { users: userRows, roles: roleRows, audit: auditRows };
}

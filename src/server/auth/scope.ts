import { and, eq, inArray, or, sql, type SQL } from "drizzle-orm";
import type { PgColumn } from "drizzle-orm/pg-core";
import { db } from "@/db";
import { sites, workOrderAssignments, workOrders } from "@/db/schema";
import { PERMISSIONS } from "@/lib/permissions";
import type { Actor } from "./actor";

export type SiteScope = {
  all: boolean;
  ids: string[];
};

/**
 * Calcule les sites visibles pour un acteur.
 * - read_all / admin : tous les sites de l'organisation
 * - read_bu : sites des business units autorisées
 * - read_site : sites explicitement affectés
 * - read_assigned : sites des interventions affectées
 */
export async function getVisibleSiteIds(actor: Actor): Promise<SiteScope> {
  if (
    actor.permissions.has(PERMISSIONS.WORK_ORDER_READ_ALL) ||
    actor.permissions.has(PERMISSIONS.ADMIN_MANAGE)
  ) {
    return { all: true, ids: [] };
  }

  const businessUnitIds = [
    ...new Set(
      actor.grants
        .filter((grant) => grant.permissions.has(PERMISSIONS.WORK_ORDER_READ_BU))
        .map((grant) => grant.businessUnitId)
        .filter((id): id is string => Boolean(id)),
    ),
  ];

  const hasSiteGrant = actor.grants.some((grant) =>
    grant.permissions.has(PERMISSIONS.WORK_ORDER_READ_SITE),
  );
  const hasAssignedScope = actor.grants.some(
    (grant) =>
      grant.permissions.has(PERMISSIONS.WORK_ORDER_READ_ASSIGNED) ||
      grant.permissions.has(PERMISSIONS.WORK_ORDER_EXECUTE),
  );

  const assignedSites = hasAssignedScope
    ? await db
        .selectDistinct({ siteId: workOrders.siteId })
        .from(workOrders)
        .innerJoin(workOrderAssignments, eq(workOrderAssignments.workOrderId, workOrders.id))
        .where(
          and(
            eq(workOrders.organizationId, actor.organizationId),
            eq(workOrderAssignments.userId, actor.userId),
          ),
        )
    : [];

  const candidateSiteIds = new Set<string>();
  if (hasSiteGrant) {
    for (const siteId of actor.siteIds) candidateSiteIds.add(siteId);
  }
  for (const row of assignedSites) candidateSiteIds.add(row.siteId);

  const conditions: SQL[] = [];
  if (businessUnitIds.length > 0) {
    conditions.push(inArray(sites.businessUnitId, businessUnitIds));
  }
  if (candidateSiteIds.size > 0) {
    conditions.push(inArray(sites.id, [...candidateSiteIds]));
  }

  if (conditions.length === 0) {
    return { all: false, ids: [] };
  }

  const rows = await db
    .select({ id: sites.id })
    .from(sites)
    .where(and(eq(sites.organizationId, actor.organizationId), or(...conditions)));

  return { all: false, ids: rows.map((row) => row.id) };
}

export function siteScopeCondition(scope: SiteScope, column: PgColumn): SQL | undefined {
  if (scope.all) return undefined;
  if (scope.ids.length === 0) return sql`false`;
  return inArray(column, scope.ids);
}

/**
 * Périmètre spécifique aux ordres de travail.
 * Contrairement au périmètre des sites, une affectation à une intervention ne
 * donne pas accès à toutes les interventions du site : seules les interventions
 * affectées sont visibles.
 */
export async function getWorkOrderScopeCondition(actor: Actor): Promise<SQL | undefined> {
  if (
    actor.permissions.has(PERMISSIONS.WORK_ORDER_READ_ALL) ||
    actor.permissions.has(PERMISSIONS.ADMIN_MANAGE)
  ) {
    return undefined;
  }

  const conditions: SQL[] = [];

  const businessUnitIds = [
    ...new Set(
      actor.grants
        .filter((grant) => grant.permissions.has(PERMISSIONS.WORK_ORDER_READ_BU))
        .map((grant) => grant.businessUnitId)
        .filter((id): id is string => Boolean(id)),
    ),
  ];
  if (businessUnitIds.length > 0) {
    conditions.push(inArray(workOrders.businessUnitId, businessUnitIds));
  }

  const hasSiteGrant = actor.grants.some((grant) =>
    grant.permissions.has(PERMISSIONS.WORK_ORDER_READ_SITE),
  );
  if (hasSiteGrant) {
    conditions.push(
      actor.siteIds.size > 0
        ? inArray(workOrders.siteId, [...actor.siteIds])
        : sql`false`,
    );
  }

  const hasAssignedGrant = actor.grants.some(
    (grant) =>
      grant.permissions.has(PERMISSIONS.WORK_ORDER_READ_ASSIGNED) ||
      grant.permissions.has(PERMISSIONS.WORK_ORDER_EXECUTE),
  );
  if (hasAssignedGrant) {
    const assignedRows = await db
      .select({ workOrderId: workOrderAssignments.workOrderId })
      .from(workOrderAssignments)
      .innerJoin(workOrders, eq(workOrderAssignments.workOrderId, workOrders.id))
      .where(
        and(
          eq(workOrderAssignments.userId, actor.userId),
          eq(workOrders.organizationId, actor.organizationId),
        ),
      );
    conditions.push(
      assignedRows.length > 0
        ? inArray(
            workOrders.id,
            assignedRows.map((row) => row.workOrderId),
          )
        : sql`false`,
    );
  }

  if (conditions.length === 0) return sql`false`;
  return or(...conditions);
}

export function assertSiteInScope(scope: SiteScope, siteId: string): boolean {
  return scope.all || scope.ids.includes(siteId);
}

/**
 * Vérifie l'accès à une intervention selon le périmètre work-order.
 * Contrairement au périmètre site, une affectation ne donne accès qu'aux
 * interventions affectées.
 */
export async function canAccessWorkOrder(
  actor: Actor,
  workOrderId: string,
): Promise<boolean> {
  const scope = await getWorkOrderScopeCondition(actor);
  const conditions = [
    eq(workOrders.id, workOrderId),
    eq(workOrders.organizationId, actor.organizationId),
  ];
  if (scope) conditions.push(scope);
  const rows = await db
    .select({ id: workOrders.id })
    .from(workOrders)
    .where(and(...conditions))
    .limit(1);
  return Boolean(rows[0]);
}

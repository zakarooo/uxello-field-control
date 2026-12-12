import { and, desc, eq, gte, inArray, lt, ne, sql, type SQL } from "drizzle-orm";
import { db } from "@/db";
import {
  anomalies,
  checklistItems,
  checklistResponses,
  checklists,
  correctiveActions,
  customers,
  equipment,
  memberships,
  sites,
  users,
  workOrders,
} from "@/db/schema";
import type { DashboardFilters } from "@/lib/filters";
import { getVisibleSiteIds, getWorkOrderScopeCondition, siteScopeCondition, type SiteScope } from "@/server/auth/scope";
import type { Actor } from "@/server/auth/actor";
import type { ChecklistResultCounts } from "@/lib/validation-workflow";
import { buildControlResults, completionMetrics } from "@/lib/dashboard-metrics";

const countExpression = sql<number>`count(*)::int`;

const openAnomalyStatuses = [
  "open",
  "acknowledged",
  "action_planned",
  "in_progress",
] as const;

export type DashboardData = {
  kpis: {
    total: number;
    planned: number;
    inProgress: number;
    pendingValidation: number;
    completed: number;
    openAnomalies: number;
    criticalAnomalies: number;
    overdueActions: number;
    completionRate: number;
    conformityRate: number;
    nonTestedControls: number;
  };
  controlResults: ChecklistResultCounts & { conformityRate: number };
  statusCounts: Record<string, number>;
  anomaliesBySeverity: Array<{ severity: string; count: number }>;
  activityCounts: Array<{ type: string; count: number }>;
  recentWorkOrders: Array<{
    id: string;
    reference: string;
    title: string;
    status: string;
    priority: string;
    type: string;
    scheduledDate: string | null;
    updatedAt: Date;
    customerName: string;
    siteName: string;
    responsibleName: string | null;
  }>;
  upcomingWorkOrders: Array<{
    id: string;
    reference: string;
    title: string;
    status: string;
    priority: string;
    siteName: string;
    scheduledDate: string | null;
  }>;
  filterOptions: {
    sites: Array<{ id: string; name: string; customerId: string; customerName: string }>;
    customers: Array<{ id: string; name: string }>;
    responsibles: Array<{ id: string; name: string }>;
  };
  scope: SiteScope;
  periodLabel: string;
};

export async function getDashboardData(
  actor: Actor,
  filters: DashboardFilters,
): Promise<DashboardData> {
  const scope = await getVisibleSiteIds(actor);
  const workOrderScope = await getWorkOrderScopeCondition(actor);
  const today = new Date().toISOString().slice(0, 10);

  const conditions: Array<SQL | undefined> = [
    eq(workOrders.organizationId, actor.organizationId),
    workOrderScope,
  ];

  if (filters.customerId) conditions.push(eq(workOrders.customerId, filters.customerId));
  if (filters.siteId) conditions.push(eq(workOrders.siteId, filters.siteId));
  if (filters.activity) conditions.push(eq(workOrders.type, filters.activity));
  if (filters.responsibleId) conditions.push(eq(workOrders.responsibleId, filters.responsibleId));

  // Périmètre hors période : sert aux indicateurs "à venir" qui ne doivent pas
  // être bornés par la période sélectionnée.
  const scopeWhere = and(
    ...conditions.filter((condition): condition is SQL => Boolean(condition)),
  );

  const periodConditions: Array<SQL | undefined> = [];
  if (filters.fromDate && filters.toDate) {
    // Une intervention sans date planifiée reste comptée via sa date de création.
    const effectiveDate = sql`coalesce(${workOrders.scheduledDate}, (${workOrders.createdAt})::date)`;
    periodConditions.push(sql`${effectiveDate} >= ${filters.fromDate}::date`);
    periodConditions.push(sql`${effectiveDate} <= ${filters.toDate}::date`);
  }

  const where = and(
    ...[...conditions, ...periodConditions].filter((condition): condition is SQL =>
      Boolean(condition),
    ),
  );

  const statusRows = await db
    .select({ status: workOrders.status, count: countExpression })
    .from(workOrders)
    .where(where)
    .groupBy(workOrders.status);

  const statusCounts: Record<string, number> = {};
  for (const row of statusRows) statusCounts[row.status] = row.count;

  const completion = completionMetrics(statusCounts);

  const activityRows = await db
    .select({ type: workOrders.type, count: countExpression })
    .from(workOrders)
    .where(where)
    .groupBy(workOrders.type);

  // Jointure externe : les contrôles sans réponse restent visibles et
  // alimentent l'indicateur "non renseigné" au lieu de disparaître.
  const controlRows = await db
    .select({ result: checklistResponses.result, count: countExpression })
    .from(checklistItems)
    .innerJoin(checklists, eq(checklistItems.checklistId, checklists.id))
    .innerJoin(workOrders, eq(checklists.workOrderId, workOrders.id))
    .leftJoin(checklistResponses, eq(checklistResponses.checklistItemId, checklistItems.id))
    .where(and(where, ne(checklistItems.applicabilityStatus, "skipped")))
    .groupBy(checklistResponses.result);

  const controlResults = buildControlResults(controlRows);

  const anomalyConditions: Array<SQL | undefined> = [
    eq(anomalies.organizationId, actor.organizationId),
    siteScopeCondition(scope, equipment.siteId),
    inArray(anomalies.status, [...openAnomalyStatuses]),
  ];
  if (filters.fromDate && filters.toDate) {
    const detectedFrom = new Date(`${filters.fromDate}T00:00:00.000Z`);
    const detectedToExclusive = new Date(`${filters.toDate}T00:00:00.000Z`);
    detectedToExclusive.setUTCDate(detectedToExclusive.getUTCDate() + 1);
    anomalyConditions.push(gte(anomalies.detectedAt, detectedFrom));
    anomalyConditions.push(lt(anomalies.detectedAt, detectedToExclusive));
  }
  if (filters.customerId) anomalyConditions.push(eq(sites.customerId, filters.customerId));
  if (filters.siteId) anomalyConditions.push(eq(equipment.siteId, filters.siteId));

  const anomalySeverityRows = await db
    .select({ severity: anomalies.severity, count: countExpression })
    .from(anomalies)
    .innerJoin(equipment, eq(anomalies.equipmentId, equipment.id))
    .innerJoin(sites, eq(equipment.siteId, sites.id))
    .where(and(...anomalyConditions.filter((condition): condition is SQL => Boolean(condition))))
    .groupBy(anomalies.severity);

  const openAnomalies = anomalySeverityRows.reduce((sum, row) => sum + row.count, 0);
  const criticalAnomalies =
    anomalySeverityRows.find((row) => row.severity === "critical")?.count ?? 0;

  // Les actions en retard sont un indicateur d'état courant : elles ne sont pas
  // bornées par la période, mais respectent le client et le site sélectionnés.
  const overdueConditions: Array<SQL | undefined> = [
    eq(anomalies.organizationId, actor.organizationId),
    siteScopeCondition(scope, equipment.siteId),
    inArray(correctiveActions.status, ["planned", "in_progress"]),
    lt(correctiveActions.dueDate, today),
  ];
  if (filters.customerId) overdueConditions.push(eq(sites.customerId, filters.customerId));
  if (filters.siteId) overdueConditions.push(eq(equipment.siteId, filters.siteId));

  const overdueRows = await db
    .select({ count: countExpression })
    .from(correctiveActions)
    .innerJoin(anomalies, eq(correctiveActions.anomalyId, anomalies.id))
    .innerJoin(equipment, eq(anomalies.equipmentId, equipment.id))
    .innerJoin(sites, eq(equipment.siteId, sites.id))
    .where(and(...overdueConditions.filter((condition): condition is SQL => Boolean(condition))));

  const recentWorkOrders = await db
    .select({
      id: workOrders.id,
      reference: workOrders.reference,
      title: workOrders.title,
      status: workOrders.status,
      priority: workOrders.priority,
      type: workOrders.type,
      scheduledDate: workOrders.scheduledDate,
      updatedAt: workOrders.updatedAt,
      customerName: customers.name,
      siteName: sites.name,
      responsibleName: users.name,
    })
    .from(workOrders)
    .innerJoin(customers, eq(workOrders.customerId, customers.id))
    .innerJoin(sites, eq(workOrders.siteId, sites.id))
    .leftJoin(users, eq(workOrders.responsibleId, users.id))
    .where(where)
    .orderBy(desc(workOrders.updatedAt))
    .limit(8);

  const upcomingConditions: Array<SQL | undefined> = [
    scopeWhere,
    gte(workOrders.scheduledDate, today),
    inArray(workOrders.status, ["planned", "assigned", "in_progress", "pending_validation"]),
  ];

  const upcomingWorkOrders = await db
    .select({
      id: workOrders.id,
      reference: workOrders.reference,
      title: workOrders.title,
      status: workOrders.status,
      priority: workOrders.priority,
      siteName: sites.name,
      scheduledDate: workOrders.scheduledDate,
    })
    .from(workOrders)
    .innerJoin(sites, eq(workOrders.siteId, sites.id))
    .where(and(...upcomingConditions.filter((condition): condition is SQL => Boolean(condition))))
    .orderBy(workOrders.scheduledDate)
    .limit(5);

  const siteRows = scope.all
    ? await db
        .select({
          id: sites.id,
          name: sites.name,
          customerId: sites.customerId,
          customerName: customers.name,
        })
        .from(sites)
        .innerJoin(customers, eq(sites.customerId, customers.id))
        .where(eq(sites.organizationId, actor.organizationId))
        .orderBy(customers.name, sites.name)
    : scope.ids.length > 0
      ? await db
          .select({
            id: sites.id,
            name: sites.name,
            customerId: sites.customerId,
            customerName: customers.name,
          })
          .from(sites)
          .innerJoin(customers, eq(sites.customerId, customers.id))
          .where(and(eq(sites.organizationId, actor.organizationId), inArray(sites.id, scope.ids)))
          .orderBy(customers.name, sites.name)
      : [];

  const customerMap = new Map<string, string>();
  for (const site of siteRows) customerMap.set(site.customerId, site.customerName);
  const customerOptions = [...customerMap.entries()]
    .map(([id, name]) => ({ id, name }))
    .sort((a, b) => a.name.localeCompare(b.name, "fr"));

  const responsibleRows = await db
    .selectDistinct({ id: users.id, name: users.name })
    .from(users)
    .innerJoin(memberships, eq(memberships.userId, users.id))
    .where(and(eq(memberships.organizationId, actor.organizationId), eq(memberships.isActive, true)))
    .orderBy(users.name);

  const periodLabel =
    filters.period === "all" ? "Tout l'historique" : `${filters.period} derniers jours`;

  return {
    kpis: {
      total: completion.total,
      planned: (statusCounts.planned ?? 0) + (statusCounts.assigned ?? 0),
      inProgress: statusCounts.in_progress ?? 0,
      pendingValidation: statusCounts.pending_validation ?? 0,
      completed: completion.completed,
      openAnomalies,
      criticalAnomalies,
      overdueActions: overdueRows[0]?.count ?? 0,
      completionRate: completion.rate,
      conformityRate: controlResults.conformityRate,
      nonTestedControls: controlResults.nonTeste + controlResults.pending,
    },
    controlResults,
    statusCounts,
    anomaliesBySeverity: anomalySeverityRows,
    activityCounts: activityRows,
    recentWorkOrders,
    upcomingWorkOrders,
    filterOptions: {
      sites: siteRows,
      customers: customerOptions,
      responsibles: responsibleRows,
    },
    scope,
    periodLabel,
  };
}

import { randomUUID } from "node:crypto";
import { eq, sql } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createDatabase, type Database } from "@/db/client";
import {
  anomalies,
  auditLogs,
  businessUnits,
  checklistItems,
  checklistResponses,
  checklists,
  customers,
  equipment,
  equipmentCategories,
  organizations,
  procedureVersions,
  procedures,
  sites,
  stopPoints,
  syncOperations,
  users,
  workOrderAssignments,
  workOrders,
} from "@/db/schema";
import { parseDashboardFilters } from "@/lib/filters";
import { PERMISSIONS } from "@/lib/permissions";
import type { Actor } from "@/server/auth/actor";
import { getVisibleSiteIds } from "@/server/auth/scope";
import { getDashboardData } from "@/server/services/dashboard";
import { getWorkOrderDetail } from "@/server/services/portfolio";

let db: Database;
let pool: ReturnType<typeof createDatabase>["pool"];

beforeAll(() => {
  const connectionString = process.env.TEST_DATABASE_URL;
  if (!connectionString) throw new Error("TEST_DATABASE_URL est requis.");
  const instance = createDatabase(connectionString);
  db = instance.db;
  pool = instance.pool;
});

afterAll(async () => {
  await pool.end();
});

function today(): string {
  return new Date().toISOString().slice(0, 10);
}

function makeActor(input: {
  organizationId: string;
  userId: string;
  businessUnitId: string | null;
  permissions: string[];
  siteIds?: string[];
  isAdmin?: boolean;
}): Actor {
  const permissionSet = new Set(input.permissions);
  return {
    userId: input.userId,
    name: "Acteur de test",
    email: "acteur@test.local",
    jobTitle: null,
    organizationId: input.organizationId,
    grants: [
      {
        membershipId: randomUUID(),
        organizationId: input.organizationId,
        businessUnitId: input.businessUnitId,
        roleCodes: ["test"],
        permissions: permissionSet,
      },
    ],
    permissions: permissionSet,
    roleCodes: ["test"],
    siteIds: new Set(input.siteIds ?? []),
    isAdmin: input.isAdmin ?? false,
  };
}

/**
 * Drizzle encapsule les erreurs PostgreSQL dans `cause`.
 * On vérifie donc le message de la cause plutôt que le message générique
 * « Failed query » produit par l'ORM.
 */
async function expectDbFailure(promise: Promise<unknown>, pattern: RegExp): Promise<void> {
  try {
    await promise;
  } catch (error) {
    const cause = (error as { cause?: { message?: string } }).cause;
    const message = `${(error as Error).message} ${cause?.message ?? ""}`;
    expect(message).toMatch(pattern);
    return;
  }
  throw new Error("La requête devait échouer, mais elle a réussi.");
}

async function createScopeFixture() {
  const organizationId = randomUUID();
  const businessUnitNorth = randomUUID();
  const businessUnitSouth = randomUUID();
  const customerId = randomUUID();
  const siteNorth = randomUUID();
  const siteSouth = randomUUID();
  const userId = `test-user-${randomUUID()}`;
  const workOrderNorth = randomUUID();
  const workOrderSouth = randomUUID();
  const workOrderSouthUnassigned = randomUUID();

  await db.insert(organizations).values({
    id: organizationId,
    name: `Organisation test ${organizationId.slice(0, 8)}`,
    slug: `org-${organizationId}`,
    isDemo: true,
  });
  await db.insert(businessUnits).values([
    { id: businessUnitNorth, organizationId, name: "Nord test", code: "N" },
    { id: businessUnitSouth, organizationId, name: "Sud test", code: "S" },
  ]);
  await db.insert(customers).values({
    id: customerId,
    organizationId,
    businessUnitId: businessUnitNorth,
    name: "Client test",
    code: "C1",
    isDemo: true,
  });
  await db.insert(sites).values([
    {
      id: siteNorth,
      organizationId,
      businessUnitId: businessUnitNorth,
      customerId,
      name: "Site Nord",
      code: "SN",
      isDemo: true,
    },
    {
      id: siteSouth,
      organizationId,
      businessUnitId: businessUnitSouth,
      customerId,
      name: "Site Sud",
      code: "SS",
      isDemo: true,
    },
  ]);
  await db.insert(users).values({
    id: userId,
    name: "Technicien test",
    email: `${userId}@test.local`,
  });
  await db.insert(workOrders).values([
    {
      id: workOrderNorth,
      organizationId,
      businessUnitId: businessUnitNorth,
      customerId,
      siteId: siteNorth,
      reference: "WO-TEST-N",
      type: "preventive",
      status: "planned",
      priority: "medium",
      title: "Intervention Nord",
      scheduledDate: today(),
    },
    {
      id: workOrderSouth,
      organizationId,
      businessUnitId: businessUnitSouth,
      customerId,
      siteId: siteSouth,
      reference: "WO-TEST-S",
      type: "preventive",
      status: "in_progress",
      priority: "high",
      title: "Intervention Sud",
      scheduledDate: today(),
    },
    {
      id: workOrderSouthUnassigned,
      organizationId,
      businessUnitId: businessUnitSouth,
      customerId,
      siteId: siteSouth,
      reference: "WO-TEST-S2",
      type: "preventive",
      status: "planned",
      priority: "medium",
      title: "Intervention Sud non affectée",
      scheduledDate: today(),
    },
  ]);
  await db.insert(workOrderAssignments).values({
    workOrderId: workOrderSouth,
    userId,
    roleOnJob: "technician",
  });

  return {
    organizationId,
    businessUnitNorth,
    businessUnitSouth,
    customerId,
    siteNorth,
    siteSouth,
    userId,
    workOrderNorth,
    workOrderSouth,
    workOrderSouthUnassigned,
  };
}

describe("périmètre des données", () => {
  it("limite un acteur d'entité aux sites de son entité", async () => {
    const fixture = await createScopeFixture();
    const actor = makeActor({
      organizationId: fixture.organizationId,
      userId: fixture.userId,
      businessUnitId: fixture.businessUnitNorth,
      permissions: [
        PERMISSIONS.WORK_ORDER_READ_BU,
        PERMISSIONS.DASHBOARD_READ,
        PERMISSIONS.SITE_READ,
        PERMISSIONS.EQUIPMENT_READ,
      ],
    });

    const scope = await getVisibleSiteIds(actor);
    expect(scope.all).toBe(false);
    expect(scope.ids).toContain(fixture.siteNorth);
    expect(scope.ids).not.toContain(fixture.siteSouth);

    const dashboard = await getDashboardData(actor, parseDashboardFilters({ period: "all" }));
    expect(dashboard.kpis.total).toBe(1);
    expect(dashboard.recentWorkOrders.map((order) => order.reference)).toEqual(["WO-TEST-N"]);
  });

  it("ajoute les sites des interventions affectées à un technicien", async () => {
    const fixture = await createScopeFixture();
    const actor = makeActor({
      organizationId: fixture.organizationId,
      userId: fixture.userId,
      businessUnitId: null,
      permissions: [
        PERMISSIONS.WORK_ORDER_READ_ASSIGNED,
        PERMISSIONS.DASHBOARD_READ,
        PERMISSIONS.SITE_READ,
        PERMISSIONS.EQUIPMENT_READ,
      ],
    });

    const scope = await getVisibleSiteIds(actor);
    expect(scope.all).toBe(false);
    expect(scope.ids).toContain(fixture.siteSouth);
    expect(scope.ids).not.toContain(fixture.siteNorth);

    const dashboard = await getDashboardData(actor, parseDashboardFilters({ period: "all" }));
    expect(dashboard.kpis.total).toBe(1);
    expect(dashboard.recentWorkOrders[0]?.reference).toBe("WO-TEST-S");

    const unassignedDetail = await getWorkOrderDetail(actor, fixture.workOrderSouthUnassigned);
    expect(unassignedDetail).toBeNull();
  });

  it("ouvre tous les sites à un acteur read_all", async () => {
    const fixture = await createScopeFixture();
    const actor = makeActor({
      organizationId: fixture.organizationId,
      userId: fixture.userId,
      businessUnitId: null,
      permissions: [PERMISSIONS.WORK_ORDER_READ_ALL, PERMISSIONS.DASHBOARD_READ],
    });

    const scope = await getVisibleSiteIds(actor);
    expect(scope.all).toBe(true);

    const dashboard = await getDashboardData(actor, parseDashboardFilters({ period: "all" }));
    expect(dashboard.kpis.total).toBe(3);
  });

  it("limite un responsable client à ses sites affectés", async () => {
    const fixture = await createScopeFixture();
    const actor = makeActor({
      organizationId: fixture.organizationId,
      userId: fixture.userId,
      businessUnitId: null,
      permissions: [
        PERMISSIONS.WORK_ORDER_READ_SITE,
        PERMISSIONS.DASHBOARD_READ,
        PERMISSIONS.SITE_READ,
      ],
      siteIds: [fixture.siteSouth],
    });

    const scope = await getVisibleSiteIds(actor);
    expect(scope.ids).toEqual([fixture.siteSouth]);
  });
});

describe("contraintes et garde-fous PostgreSQL", () => {
  it("exige une justification pour un contrôle non testé", async () => {
    const fixture = await createScopeFixture();
    const procedureId = randomUUID();
    const procedureVersionId = randomUUID();
    const checklistId = randomUUID();
    const checklistItemId = randomUUID();

    await db.insert(procedures).values({
      id: procedureId,
      organizationId: fixture.organizationId,
      reference: `PROC-${procedureId.slice(0, 8)}`,
      title: "Procédure test",
      interventionType: "preventive",
      status: "draft",
    });
    await db.insert(procedureVersions).values({
      id: procedureVersionId,
      procedureId,
      versionNumber: 1,
      status: "draft",
    });
    await db.insert(checklists).values({
      id: checklistId,
      workOrderId: fixture.workOrderNorth,
      procedureVersionId,
    });
    await db.insert(checklistItems).values({
      id: checklistItemId,
      checklistId,
      position: 1,
      label: "Point de contrôle",
    });

    await expectDbFailure(
      db.insert(checklistResponses).values({
        checklistItemId,
        result: "non_teste",
      }),
      /checklist_responses_justification_check/,
    );

    const inserted = await db
      .insert(checklistResponses)
      .values({
        checklistItemId,
        result: "non_teste",
        justification: "Essai impossible pendant l'exploitation.",
      })
      .returning({ id: checklistResponses.id });
    expect(inserted).toHaveLength(1);
  });

  it("empêche une anomalie critique validée sans preuve de résolution", async () => {
    const fixture = await createScopeFixture();
    const categoryId = randomUUID();
    const equipmentId = randomUUID();
    const anomalyId = randomUUID();

    await db.insert(equipmentCategories).values({
      id: categoryId,
      organizationId: fixture.organizationId,
      name: "Catégorie test",
      code: `CAT-${categoryId.slice(0, 8)}`,
      family: "Test",
    });
    await db.insert(equipment).values({
      id: equipmentId,
      organizationId: fixture.organizationId,
      siteId: fixture.siteNorth,
      categoryId,
      internalRef: `EQ-${equipmentId.slice(0, 8)}`,
    });

    await expectDbFailure(
      db.insert(anomalies).values({
        id: anomalyId,
        organizationId: fixture.organizationId,
        equipmentId,
        reference: `ANO-${anomalyId.slice(0, 8)}`,
        title: "Anomalie critique test",
        severity: "critical",
        status: "validated",
      }),
      /anomalies_critical_resolution_check/,
    );

    const inserted = await db
      .insert(anomalies)
      .values({
        organizationId: fixture.organizationId,
        equipmentId,
        reference: `ANO-OK-${anomalyId.slice(0, 8)}`,
        title: "Anomalie critique avec preuve",
        severity: "critical",
        status: "validated",
        resolutionValidatedBy: fixture.userId,
        resolutionEvidence: "PV fictif de résolution.",
      })
      .returning({ id: anomalies.id });
    expect(inserted).toHaveLength(1);
  });

  it("rend une version publiée puis archivée immuable", async () => {
    const fixture = await createScopeFixture();
    const procedureId = randomUUID();
    const versionId = randomUUID();

    await db.insert(procedures).values({
      id: procedureId,
      organizationId: fixture.organizationId,
      reference: `PROC-${procedureId.slice(0, 8)}`,
      title: "Procédure versionnée",
      interventionType: "preventive",
      status: "published",
    });
    await db.insert(procedureVersions).values({
      id: versionId,
      procedureId,
      versionNumber: 1,
      status: "published",
      summary: "Version initiale",
    });

    await expectDbFailure(
      db.update(procedureVersions).set({ summary: "Modification interdite" }).where(eq(procedureVersions.id, versionId)),
      /immuable/,
    );

    await db.update(procedureVersions).set({ status: "archived" }).where(eq(procedureVersions.id, versionId));

    await expectDbFailure(
      db.update(procedureVersions).set({ summary: "Modification après archivage" }).where(eq(procedureVersions.id, versionId)),
      /archivée est immuable/,
    );
  });

  it("bloque la modification et la suppression du journal d'audit", async () => {
    const organizationId = randomUUID();
    await db.insert(organizations).values({
      id: organizationId,
      name: "Organisation audit",
      slug: `audit-${organizationId}`,
    });
    const auditId = randomUUID();
    await db.insert(auditLogs).values({
      id: auditId,
      organizationId,
      action: "create",
      entityType: "test",
      entityId: auditId,
      hash: "hash-test",
    });

    await expectDbFailure(
      db.update(auditLogs).set({ entityType: "modifié" }).where(eq(auditLogs.id, auditId)),
      /append-only/,
    );

    await expectDbFailure(db.delete(auditLogs).where(eq(auditLogs.id, auditId)), /append-only/);
  });

  it("exige une preuve pour lever un point d'arrêt", async () => {
    const fixture = await createScopeFixture();
    await expectDbFailure(
      db.insert(stopPoints).values({
        workOrderId: fixture.workOrderNorth,
        label: "Point d'arrêt test",
        status: "released",
        blocking: true,
      }),
      /stop_points_release_check/,
    );
  });

  it("prévient les doublons de synchronisation", async () => {
    const fixture = await createScopeFixture();
    const operationId = randomUUID();
    const first = await db
      .insert(syncOperations)
      .values({
        userId: fixture.userId,
        clientOperationId: operationId,
        entityType: "checklist_response",
        operation: "upsert",
      })
      .returning({ id: syncOperations.id });
    expect(first).toHaveLength(1);

    await expectDbFailure(
      db.insert(syncOperations).values({
        userId: fixture.userId,
        clientOperationId: operationId,
        entityType: "checklist_response",
        operation: "upsert",
      }),
      /sync_operations_user_client_unique/,
    );
  });

  it("applique les migrations versionnées", async () => {
    const result = await db.execute(sql`select count(*)::int as count from drizzle.__drizzle_migrations`);
    expect(Number(result.rows[0]?.count)).toBeGreaterThanOrEqual(3);
  });

  it("interdit au rôle applicatif de modifier le journal d'audit", async () => {
    const connectionString = process.env.TEST_APP_DATABASE_URL;
    if (!connectionString) return;

    const app = createDatabase(connectionString);
    try {
      const rows = await app.db.select({ id: auditLogs.id }).from(auditLogs).limit(1);
      if (rows[0]) {
        await expectDbFailure(
          app.db.update(auditLogs).set({ entityType: "interdit" }).where(eq(auditLogs.id, rows[0].id)),
          /permission denied/,
        );
      }
    } finally {
      await app.pool.end();
    }
  });
});

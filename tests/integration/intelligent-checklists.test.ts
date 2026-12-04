import { randomUUID } from "node:crypto";
import { eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createDatabase, type Database } from "@/db/client";
import {
  anomalies,
  checklistItems,
  checklistResponses,
  checklists,
  businessUnits,
  customers,
  equipment,
  equipmentCategories,
  organizations,
  procedureRequests,
  procedureSteps,
  procedureVersions,
  procedures,
  sites,
  workOrderEquipment,
  workOrders,
} from "@/db/schema";
import { PERMISSIONS } from "@/lib/permissions";
import type { Actor } from "@/server/auth/actor";
import { getWorkOrderClosureBlockers } from "@/server/services/execution";
import {
  generateChecklistsForWorkOrder,
  getWorkOrderChecklistCoverage,
} from "@/server/services/procedures";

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

function makeActor(organizationId: string): Actor {
  const permissions = new Set<string>([
    PERMISSIONS.WORK_ORDER_MANAGE,
    PERMISSIONS.WORK_ORDER_EXECUTE,
    PERMISSIONS.WORK_ORDER_READ_ALL,
    PERMISSIONS.PROCEDURE_MANAGE,
    PERMISSIONS.PROCEDURE_READ,
  ]);
  return {
    userId: "intelligent-checklists-user",
    name: "Acteur checklists",
    email: "checklists@test.local",
    jobTitle: null,
    organizationId,
    grants: [
      {
        membershipId: randomUUID(),
        organizationId,
        businessUnitId: null,
        roleCodes: ["test"],
        permissions,
      },
    ],
    permissions,
    roleCodes: ["test"],
    siteIds: new Set(),
    isAdmin: false,
  };
}

async function addCategory(
  organizationId: string,
  suffix: string,
  family = "Test",
) {
  const id = randomUUID();
  await db.insert(equipmentCategories).values({
    id,
    organizationId,
    name: `Catégorie ${suffix}`,
    code: `CAT-${suffix}-${id.slice(0, 6)}`,
    family,
  });
  return id;
}

async function createOrganization() {
  const organizationId = randomUUID();
  await db.insert(organizations).values({
    id: organizationId,
    name: "Organisation checklists intelligentes",
    slug: `intelligent-${organizationId}`,
  });
  return organizationId;
}

async function addPublishedProcedure(
  organizationId: string,
  categoryId: string,
  suffix: string,
  options?: {
    equipmentStatusCondition?: string;
    requiresMeasurement?: boolean;
    measurementUnit?: string;
    requiresPhoto?: boolean;
    requiresSignature?: boolean;
  },
) {
  const procedureId = randomUUID();
  const versionId = randomUUID();
  await db.insert(procedures).values({
    id: procedureId,
    organizationId,
    reference: `PROC-${suffix}-${procedureId.slice(0, 6)}`,
    title: `Procédure ${suffix}`,
    equipmentCategoryId: categoryId,
    interventionType: "preventive",
    status: "draft",
  });
  await db.insert(procedureVersions).values({
    id: versionId,
    procedureId,
    versionNumber: 1,
    status: "draft",
  });
  await db.insert(procedureSteps).values({
    procedureVersionId: versionId,
    position: 1,
    title: `Contrôle ${suffix}`,
    criteria: "Critère fictif de démonstration.",
    controlType: options?.requiresMeasurement ? "measurement" : "visual",
    isMandatory: true,
    requiresMeasurement: options?.requiresMeasurement ?? false,
    measurementUnit: options?.measurementUnit ?? null,
    requiresPhoto: options?.requiresPhoto ?? false,
    requiresSignature: options?.requiresSignature ?? false,
    conditionRule: options?.equipmentStatusCondition
      ? {
          type: "equipment_status",
          operator: "equals",
          value: options.equipmentStatusCondition,
          label: "Contrôle conditionnel de test",
        }
      : null,
    conditionLabel: options?.equipmentStatusCondition
      ? "Contrôle conditionnel de test"
      : null,
  });
  await db
    .update(procedureVersions)
    .set({ status: "published", publishedAt: new Date() })
    .where(eq(procedureVersions.id, versionId));
  return versionId;
}

async function createWorkOrderFixture(
  equipmentDefinitions: Array<{ categoryId: string; status?: "in_service" | "degraded" }>,
  proceduresToCreate: string[],
  organizationId = randomUUID(),
) {
  const businessUnitId = randomUUID();
  const customerId = randomUUID();
  const siteId = randomUUID();
  const workOrderId = randomUUID();

  const organizationExists = await db
    .select({ id: organizations.id })
    .from(organizations)
    .where(eq(organizations.id, organizationId))
    .limit(1);
  if (!organizationExists[0]) {
    await db.insert(organizations).values({
      id: organizationId,
      name: "Organisation checklists intelligentes",
      slug: `intelligent-${organizationId}`,
    });
  }
  await db.insert(businessUnits).values({
    id: businessUnitId,
    organizationId,
    name: "Entité checklists",
    code: "BU-INT",
  });
  await db.insert(customers).values({
    id: customerId,
    organizationId,
    businessUnitId,
    name: "Client checklists",
    code: "C-INT",
  });
  await db.insert(sites).values({
    id: siteId,
    organizationId,
    businessUnitId,
    customerId,
    name: "Site checklists",
    code: "S-INT",
  });

  for (const categoryId of proceduresToCreate) {
    await addPublishedProcedure(organizationId, categoryId, categoryId.slice(0, 6));
  }

  const equipmentIds: string[] = [];
  for (const [index, definition] of equipmentDefinitions.entries()) {
    const equipmentId = randomUUID();
    equipmentIds.push(equipmentId);
    await db.insert(equipment).values({
      id: equipmentId,
      organizationId,
      siteId,
      categoryId: definition.categoryId,
      internalRef: `EQ-INT-${index}-${equipmentId.slice(0, 5)}`,
      status: definition.status ?? "in_service",
    });
  }

  await db.insert(workOrders).values({
    id: workOrderId,
    organizationId,
    businessUnitId,
    customerId,
    siteId,
    reference: `WO-INT-${workOrderId.slice(0, 8)}`,
    type: "preventive",
    status: "planned",
    priority: "medium",
    title: "Intervention multi-équipements",
  });
  await db.insert(workOrderEquipment).values(
    equipmentIds.map((equipmentId) => ({ workOrderId, equipmentId })),
  );

  return { organizationId, workOrderId, equipmentIds };
}

describe("génération intelligente des checklists", () => {
  it("génère une checklist distincte pour plusieurs équipements de même famille", async () => {
    const organizationId = await createOrganization();
    const categoryId = await addCategory(organizationId, "SPR");
    const fixture = await createWorkOrderFixture(
      [
        { categoryId },
        { categoryId },
      ],
      [categoryId],
      organizationId,
    );
    const result = await generateChecklistsForWorkOrder(
      makeActor(fixture.organizationId),
      fixture.workOrderId,
    );
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.created).toBe(2);
    expect(result.missing).toHaveLength(0);

    const generated = await db
      .select({ id: checklists.id, equipmentId: checklists.equipmentId })
      .from(checklists)
      .where(eq(checklists.workOrderId, fixture.workOrderId));
    expect(new Set(generated.map((row) => row.equipmentId)).size).toBe(2);
  });

  it("génère une checklist par famille sur une intervention multi-familles", async () => {
    const organizationId = await createOrganization();
    const sprinkler = await addCategory(organizationId, "SPR");
    const ssi = await addCategory(organizationId, "SSI");
    const smoke = await addCategory(organizationId, "DES");
    const fixture = await createWorkOrderFixture(
      [
        { categoryId: sprinkler },
        { categoryId: ssi },
        { categoryId: smoke },
      ],
      [sprinkler, ssi, smoke],
      organizationId,
    );

    const result = await generateChecklistsForWorkOrder(
      makeActor(fixture.organizationId),
      fixture.workOrderId,
    );
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.created).toBe(3);
    expect(result.missing).toHaveLength(0);
  });

  it("signale les équipements sans procédure applicable", async () => {
    const organizationId = await createOrganization();
    const covered = await addCategory(organizationId, "SPR");
    const uncovered = await addCategory(organizationId, "SSI");
    const fixture = await createWorkOrderFixture(
      [
        { categoryId: covered },
        { categoryId: uncovered },
      ],
      [covered],
      organizationId,
    );

    const result = await generateChecklistsForWorkOrder(
      makeActor(fixture.organizationId),
      fixture.workOrderId,
    );
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.created).toBe(1);
    expect(result.missing).toHaveLength(1);
    expect(result.missing[0].categoryName).toContain("SSI");
  });

  it("reste idempotente sur une intervention multi-équipements", async () => {
    const organizationId = await createOrganization();
    const categoryId = await addCategory(organizationId, "SPR");
    const fixture = await createWorkOrderFixture(
      [{ categoryId }, { categoryId }],
      [categoryId],
      organizationId,
    );
    const actor = makeActor(fixture.organizationId);

    const first = await generateChecklistsForWorkOrder(actor, fixture.workOrderId);
    const second = await generateChecklistsForWorkOrder(actor, fixture.workOrderId);
    expect(first.ok).toBe(true);
    expect(second.ok).toBe(true);
    if (!first.ok || !second.ok) return;
    expect(first.created).toBe(2);
    expect(second.created).toBe(0);
    expect(second.skipped).toBe(2);
  });

  it("marque un contrôle conditionnel non applicable selon l'état de l'équipement", async () => {
    const organizationId = await createOrganization();
    const categoryId = await addCategory(organizationId, "COND");
    const fixture = await createWorkOrderFixture(
      [{ categoryId, status: "in_service" }],
      [],
      organizationId,
    );
    await addPublishedProcedure(organizationId, categoryId, "COND", {
      equipmentStatusCondition: "degraded",
    });

    const result = await generateChecklistsForWorkOrder(
      makeActor(fixture.organizationId),
      fixture.workOrderId,
    );
    expect(result.ok).toBe(true);
    if (!result.ok) return;

    const items = await db
      .select({
        applicabilityStatus: checklistItems.applicabilityStatus,
        skipReason: checklistItems.skipReason,
      })
      .from(checklistItems)
      .innerJoin(checklists, eq(checklistItems.checklistId, checklists.id))
      .where(eq(checklists.workOrderId, fixture.workOrderId));
    expect(items[0]?.applicabilityStatus).toBe("skipped");
    expect(items[0]?.skipReason).toContain("conditionnel");
  });

  it("bloque la clôture tant qu'un contrôle obligatoire n'a pas de résultat", async () => {
    const organizationId = await createOrganization();
    const categoryId = await addCategory(organizationId, "CLOSE");
    const fixture = await createWorkOrderFixture(
      [{ categoryId }],
      [categoryId],
      organizationId,
    );
    const actor = makeActor(organizationId);
    await generateChecklistsForWorkOrder(actor, fixture.workOrderId);

    const blockers = await getWorkOrderClosureBlockers(organizationId, fixture.workOrderId);
    expect(blockers.missingResults).toBe(1);
    expect(blockers.missingMeasurements).toBe(0);
    expect(blockers.missingPhotos).toBe(0);
    expect(blockers.missingSignatures).toBe(0);
  });

  it("bloque la clôture pour mesure, photo et signature obligatoires manquantes", async () => {
    const organizationId = await createOrganization();
    const categoryId = await addCategory(organizationId, "NEED");
    const fixture = await createWorkOrderFixture([{ categoryId }], [], organizationId);
    await addPublishedProcedure(organizationId, categoryId, "NEED", {
      requiresMeasurement: true,
      measurementUnit: "bar",
      requiresPhoto: true,
      requiresSignature: true,
    });
    const actor = makeActor(organizationId);
    const generation = await generateChecklistsForWorkOrder(actor, fixture.workOrderId);
    expect(generation.ok).toBe(true);

    const items = await db
      .select({ id: checklistItems.id })
      .from(checklistItems)
      .innerJoin(checklists, eq(checklistItems.checklistId, checklists.id))
      .where(eq(checklists.workOrderId, fixture.workOrderId));
    await db.insert(checklistResponses).values({
      checklistItemId: items[0].id,
      result: "conforme",
      comment: "Contrôle conforme fictif.",
      respondedAt: new Date(),
    });

    const blockers = await getWorkOrderClosureBlockers(organizationId, fixture.workOrderId);
    expect(blockers.missingResults).toBe(0);
    expect(blockers.missingMeasurements).toBe(1);
    expect(blockers.missingPhotos).toBe(1);
    expect(blockers.missingSignatures).toBe(1);
  });

  it("ne bloque pas la clôture sur un contrôle non applicable par règle", async () => {
    const organizationId = await createOrganization();
    const categoryId = await addCategory(organizationId, "SKIP");
    const fixture = await createWorkOrderFixture([{ categoryId }], [], organizationId);
    await addPublishedProcedure(organizationId, categoryId, "SKIP", {
      equipmentStatusCondition: "degraded",
    });
    const actor = makeActor(organizationId);
    await generateChecklistsForWorkOrder(actor, fixture.workOrderId);

    const blockers = await getWorkOrderClosureBlockers(organizationId, fixture.workOrderId);
    expect(blockers.missingResults).toBe(0);
  });

  it("trace une demande de fiche pour un équipement sans checklist", async () => {
    const organizationId = await createOrganization();
    const categoryId = await addCategory(organizationId, "REQ");
    const fixture = await createWorkOrderFixture([{ categoryId }], [], organizationId);
    const actor = makeActor(organizationId);

    const coverage = await getWorkOrderChecklistCoverage(actor, fixture.workOrderId);
    expect(coverage).toHaveLength(1);
    expect(coverage[0].hasChecklist).toBe(false);

    await db.insert(procedureRequests).values({
      organizationId,
      workOrderId: fixture.workOrderId,
      equipmentId: fixture.equipmentIds[0],
      equipmentCategoryId: categoryId,
      message: "Fiche absente pour cette famille.",
    });

    const updated = await getWorkOrderChecklistCoverage(actor, fixture.workOrderId);
    expect(updated[0].requestStatus).toBe("open");
    expect(updated[0].requestMessage).toContain("Fiche absente");
  });

  it("empêche deux anomalies liées à la même réponse de contrôle", async () => {
    const organizationId = await createOrganization();
    const categoryId = await addCategory(organizationId, "ANO");
    const fixture = await createWorkOrderFixture(
      [{ categoryId }],
      [categoryId],
      organizationId,
    );
    const actor = makeActor(organizationId);
    await generateChecklistsForWorkOrder(actor, fixture.workOrderId);

    const items = await db
      .select({ id: checklistItems.id })
      .from(checklistItems)
      .innerJoin(checklists, eq(checklistItems.checklistId, checklists.id))
      .where(eq(checklists.workOrderId, fixture.workOrderId));
    const [response] = await db
      .insert(checklistResponses)
      .values({
        checklistItemId: items[0].id,
        result: "non_conforme",
        comment: "Non-conformité fictive de test.",
        respondedAt: new Date(),
      })
      .returning({ id: checklistResponses.id });

    await db.insert(anomalies).values({
      organizationId,
      workOrderId: fixture.workOrderId,
      equipmentId: fixture.equipmentIds[0],
      checklistResponseId: response.id,
      reference: "ANO-INT-001",
      title: "Anomalie liée au contrôle",
      severity: "high",
      priority: "high",
    });

    let failed = false;
    try {
      await db.insert(anomalies).values({
        organizationId,
        workOrderId: fixture.workOrderId,
        equipmentId: fixture.equipmentIds[0],
        checklistResponseId: response.id,
        reference: "ANO-INT-002",
        title: "Doublon interdit",
        severity: "high",
        priority: "high",
      });
    } catch {
      failed = true;
    }
    expect(failed).toBe(true);
  });
});

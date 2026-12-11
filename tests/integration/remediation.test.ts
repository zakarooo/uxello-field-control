import { randomUUID } from "node:crypto";
import { eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createDatabase, type Database } from "@/db/client";
import {
  anomalies,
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
  reportVersions,
  reports,
  signatures,
  sites,
  validations,
  workOrderEquipment,
  workOrders,
} from "@/db/schema";
import { getWorkOrderClosureBlockers } from "@/server/services/execution";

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

async function expectDbFailure(promise: Promise<unknown>, pattern: RegExp) {
  let error: unknown;
  try {
    await promise;
  } catch (caught) {
    error = caught;
  }
  expect(error).toBeTruthy();
  const cause =
    error && typeof error === "object" && "cause" in error
      ? (error as { cause?: unknown }).cause
      : error;
  expect(String(cause ?? error)).toMatch(pattern);
}

async function createFixture() {
  const organizationId = randomUUID();
  const businessUnitId = randomUUID();
  const customerId = randomUUID();
  const siteId = randomUUID();
  const workOrderId = randomUUID();
  const categoryId = randomUUID();
  const equipmentId = randomUUID();

  await db.insert(organizations).values({
    id: organizationId,
    name: "Organisation remédiation",
    slug: `remediation-${organizationId}`,
  });
  await db.insert(businessUnits).values({
    id: businessUnitId,
    organizationId,
    name: "Entité remédiation",
    code: "BU-REM",
  });
  await db.insert(customers).values({
    id: customerId,
    organizationId,
    businessUnitId,
    name: "Client remédiation",
    code: "C-REM",
  });
  await db.insert(sites).values({
    id: siteId,
    organizationId,
    businessUnitId,
    customerId,
    name: "Site remédiation",
    code: "S-REM",
  });
  await db.insert(equipmentCategories).values({
    id: categoryId,
    organizationId,
    name: "Catégorie remédiation",
    code: `CAT-${categoryId.slice(0, 6)}`,
    family: "Test",
  });
  await db.insert(equipment).values({
    id: equipmentId,
    organizationId,
    siteId,
    categoryId,
    internalRef: `EQ-REM-${equipmentId.slice(0, 6)}`,
  });
  await db.insert(workOrders).values({
    id: workOrderId,
    organizationId,
    businessUnitId,
    customerId,
    siteId,
    reference: `WO-REM-${workOrderId.slice(0, 8)}`,
    type: "preventive",
    status: "in_progress",
    priority: "medium",
    title: "Intervention remédiation",
  });
  await db.insert(workOrderEquipment).values({ workOrderId, equipmentId });

  return { organizationId, workOrderId, equipmentId, categoryId, siteId };
}

describe("remédiation des constats Phase 4", () => {
  it("bloque la clôture d'un contrôle non conforme sans anomalie liée", async () => {
    const fixture = await createFixture();
    const procedureId = randomUUID();
    const versionId = randomUUID();
    const checklistId = randomUUID();
    const itemId = randomUUID();
    const responseId = randomUUID();

    await db.insert(procedures).values({
      id: procedureId,
      organizationId: fixture.organizationId,
      reference: `PROC-REM-${procedureId.slice(0, 6)}`,
      title: "Procédure remédiation",
      equipmentCategoryId: fixture.categoryId,
      interventionType: "preventive",
    });
    await db.insert(procedureVersions).values({
      id: versionId,
      procedureId,
      versionNumber: 1,
      status: "published",
      publishedAt: new Date(),
    });
    await db.insert(checklists).values({
      id: checklistId,
      workOrderId: fixture.workOrderId,
      equipmentId: fixture.equipmentId,
      procedureVersionId: versionId,
      status: "draft",
    });
    await db.insert(checklistItems).values({
      id: itemId,
      checklistId,
      position: 1,
      label: "Contrôle non conforme",
      isMandatory: true,
      snapshot: {},
    });
    await db.insert(checklistResponses).values({
      id: responseId,
      checklistItemId: itemId,
      result: "non_conforme",
      comment: "Défaut fictif de test.",
      respondedAt: new Date(),
    });

    const withoutAnomaly = await getWorkOrderClosureBlockers(
      fixture.organizationId,
      fixture.workOrderId,
    );
    expect(withoutAnomaly.nonConformingWithoutAnomaly).toBe(1);

    await db.insert(anomalies).values({
      organizationId: fixture.organizationId,
      workOrderId: fixture.workOrderId,
      equipmentId: fixture.equipmentId,
      checklistResponseId: responseId,
      reference: `ANO-REM-${responseId.slice(0, 6)}`,
      title: "Anomalie liée au contrôle",
      severity: "high",
      priority: "high",
    });

    const withAnomaly = await getWorkOrderClosureBlockers(
      fixture.organizationId,
      fixture.workOrderId,
    );
    expect(withAnomaly.nonConformingWithoutAnomaly).toBe(0);
  });

  it("rend les signatures immuables et les validations définitivement décidées", async () => {
    const fixture = await createFixture();
    const validationId = randomUUID();
    const signatureId = randomUUID();

    await db.insert(validations).values({
      id: validationId,
      organizationId: fixture.organizationId,
      workOrderId: fixture.workOrderId,
      level: "manager",
      label: "Validation test",
      position: 1,
      validationCycle: 1,
      decision: "pending",
    });
    await db.insert(signatures).values({
      id: signatureId,
      validationId,
      signerName: "Test",
      signerRole: "Validateur",
      documentType: "work_order",
      documentId: fixture.workOrderId,
      decision: "approved",
      evidenceHash: "a".repeat(64),
    });

    await expectDbFailure(
      db.update(signatures).set({ comment: "modification" }).where(eq(signatures.id, signatureId)),
      /immuables/,
    );
    await expectDbFailure(
      db.delete(signatures).where(eq(signatures.id, signatureId)),
      /immuables/,
    );

    await db
      .update(validations)
      .set({ decision: "approved", decidedAt: new Date() })
      .where(eq(validations.id, validationId));

    await expectDbFailure(
      db.update(validations).set({ comment: "deuxième décision" }).where(eq(validations.id, validationId)),
      /immuable/,
    );
  });

  it("interdit une version non archivée sous un rapport archivé", async () => {
    const fixture = await createFixture();
    const reportId = randomUUID();

    await db.insert(reports).values({
      id: reportId,
      organizationId: fixture.organizationId,
      workOrderId: fixture.workOrderId,
      reportNumber: `RPT-REM-${reportId.slice(0, 6)}`,
      status: "archived",
      currentVersion: 1,
      archivedAt: new Date(),
    });
    await db.insert(reportVersions).values({
      reportId,
      versionNumber: 1,
      storageKey: `${fixture.organizationId}/v1.pdf`,
      sha256: "b".repeat(64),
      snapshot: {},
      isArchived: true,
    });

    await expectDbFailure(
      db.insert(reportVersions).values({
        reportId,
        versionNumber: 2,
        storageKey: `${fixture.organizationId}/v2.pdf`,
        sha256: "c".repeat(64),
        snapshot: {},
        isArchived: false,
      }),
      /non archivée/,
    );
  });
});

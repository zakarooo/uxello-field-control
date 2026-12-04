import { randomUUID } from "node:crypto";
import { eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createDatabase, type Database } from "@/db/client";
import {
  checklistItems,
  checklists,
  businessUnits,
  customers,
  equipment,
  equipmentCategories,
  organizations,
  procedureSteps,
  procedureVersions,
  procedures,
  sites,
  workOrderEquipment,
  workOrders,
} from "@/db/schema";
import { PERMISSIONS } from "@/lib/permissions";
import type { Actor } from "@/server/auth/actor";
import { generateChecklistsForWorkOrder } from "@/server/services/procedures";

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

function actorFor(organizationId: string): Actor {
  const permissions = new Set<string>([
    PERMISSIONS.WORK_ORDER_MANAGE,
    PERMISSIONS.WORK_ORDER_READ_ALL,
    PERMISSIONS.PROCEDURE_MANAGE,
    PERMISSIONS.PROCEDURE_READ,
  ]);
  return {
    userId: "procedure-test-user",
    name: "Acteur procédure",
    email: "procedure@test.local",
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

async function expectDbFailure(promise: Promise<unknown>, pattern: RegExp) {
  try {
    await promise;
  } catch (error) {
    const cause = (error as { cause?: { message?: string } }).cause;
    expect(`${(error as Error).message} ${cause?.message ?? ""}`).toMatch(pattern);
    return;
  }
  throw new Error("La requête devait échouer.");
}

async function createFixture() {
  const organizationId = randomUUID();
  const businessUnitId = randomUUID();
  const customerId = randomUUID();
  const siteId = randomUUID();
  const categoryId = randomUUID();
  const equipmentId = randomUUID();
  const workOrderId = randomUUID();
  const procedureId = randomUUID();
  const versionId = randomUUID();

  await db.insert(organizations).values({
    id: organizationId,
    name: "Organisation procédure test",
    slug: `proc-${organizationId}`,
  });
  await db.insert(businessUnits).values({
    id: businessUnitId,
    organizationId,
    name: "Entité procédure",
    code: "BU-PROC",
  });
  await db.insert(customers).values({
    id: customerId,
    organizationId,
    businessUnitId,
    name: "Client procédure",
    code: "C-PROC",
  });
  await db.insert(sites).values({
    id: siteId,
    organizationId,
    businessUnitId,
    customerId,
    name: "Site procédure",
    code: "S-PROC",
  });
  await db.insert(equipmentCategories).values({
    id: categoryId,
    organizationId,
    name: "Catégorie procédure",
    code: `CAT-${categoryId.slice(0, 8)}`,
    family: "Test",
  });
  await db.insert(equipment).values({
    id: equipmentId,
    organizationId,
    siteId,
    categoryId,
    internalRef: `EQ-${equipmentId.slice(0, 8)}`,
  });
  await db.insert(procedures).values({
    id: procedureId,
    organizationId,
    reference: "PROC-TEST-001",
    title: "Procédure test",
    equipmentCategoryId: categoryId,
    interventionType: "preventive",
    status: "draft",
  });
  await db.insert(procedureVersions).values({
    id: versionId,
    procedureId,
    versionNumber: 1,
    status: "draft",
    summary: "Version de test",
  });
  await db.insert(procedureSteps).values([
    {
      procedureVersionId: versionId,
      position: 1,
      title: "Contrôle visuel",
      description: "Vérifier l'état.",
      criteria: "Aucun défaut visible.",
      controlType: "visual",
      isMandatory: true,
    },
    {
      procedureVersionId: versionId,
      position: 2,
      title: "Relevé de pression",
      criteria: "Valeur dans la plage fictive.",
      controlType: "measurement",
      requiresMeasurement: true,
      measurementUnit: "bar",
    },
  ]);
  await db
    .update(procedureVersions)
    .set({ status: "published", publishedAt: new Date() })
    .where(eq(procedureVersions.id, versionId));

  await db.insert(workOrders).values({
    id: workOrderId,
    organizationId,
    businessUnitId,
    customerId,
    siteId,
    reference: "WO-PROC-001",
    type: "preventive",
    status: "planned",
    priority: "medium",
    title: "Intervention procédure",
    procedureVersionId: versionId,
  });
  await db.insert(workOrderEquipment).values({ workOrderId, equipmentId });

  return { organizationId, workOrderId, versionId, procedureId };
}

describe("référentiel et checklists", () => {
  it("génère une checklist depuis une procédure publiée puis évite les doublons", async () => {
    const fixture = await createFixture();
    const actor = actorFor(fixture.organizationId);

    const first = await generateChecklistsForWorkOrder(actor, fixture.workOrderId);
    expect(first.ok).toBe(true);
    if (!first.ok) return;
    expect(first.created).toBe(1);
    expect(first.skipped).toBe(0);

    const generated = await db
      .select({ id: checklists.id })
      .from(checklists)
      .where(eq(checklists.workOrderId, fixture.workOrderId));
    expect(generated).toHaveLength(1);

    const items = await db
      .select({ id: checklistItems.id })
      .from(checklistItems)
      .where(eq(checklistItems.checklistId, generated[0].id));
    expect(items).toHaveLength(2);

    const second = await generateChecklistsForWorkOrder(actor, fixture.workOrderId);
    expect(second.ok).toBe(true);
    if (!second.ok) return;
    expect(second.created).toBe(0);
    expect(second.skipped).toBe(1);
  });

  it("refuse de modifier les étapes d'une version publiée", async () => {
    const fixture = await createFixture();
    const steps = await db
      .select({ id: procedureSteps.id })
      .from(procedureSteps)
      .where(eq(procedureSteps.procedureVersionId, fixture.versionId));

    await expectDbFailure(
      db.update(procedureSteps).set({ title: "Modification interdite" }).where(eq(procedureSteps.id, steps[0].id)),
      /immuable/,
    );
    await expectDbFailure(
      db.delete(procedureSteps).where(eq(procedureSteps.id, steps[0].id)),
      /immuable/,
    );
    await expectDbFailure(
      db.insert(procedureSteps).values({
        procedureVersionId: fixture.versionId,
        position: 3,
        title: "Nouvelle étape interdite",
      }),
      /immuable/,
    );
  });

  it("signale une génération sans procédure publiée applicable", async () => {
    const fixture = await createFixture();
    const actor = actorFor(fixture.organizationId);
    await db
      .update(procedureVersions)
      .set({ status: "archived" })
      .where(eq(procedureVersions.id, fixture.versionId));

    const result = await generateChecklistsForWorkOrder(actor, fixture.workOrderId);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.created).toBe(0);
    expect(result.skipped).toBe(0);
    expect(result.missing).toHaveLength(1);
  });
});

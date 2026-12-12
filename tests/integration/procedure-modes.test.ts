import { randomUUID } from "node:crypto";
import { and, eq, inArray } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createDatabase, type Database } from "@/db/client";
import {
  businessUnits,
  checklistItems,
  checklistResponses,
  checklists,
  customers,
  equipment,
  equipmentCategories,
  organizations,
  procedurePhases,
  procedureResources,
  procedureReviews,
  procedureRisks,
  procedureSafetyMeasures,
  procedureSteps,
  procedureVersions,
  procedures,
  sites,
  stopPoints,
  users,
  workOrderEquipment,
  workOrders,
} from "@/db/schema";
import { PERMISSIONS } from "@/lib/permissions";
import type { Actor } from "@/server/auth/actor";
import {
  getChecklistPhaseGateBlockers,
  getExecutionWorkspace,
} from "@/server/services/execution";
import { generateChecklistsForWorkOrder } from "@/server/services/procedures";
import { buildWorkOrderReportSnapshot } from "@/server/services/reports";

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

function actorFor(organizationId: string, userId: string): Actor {
  const permissions = new Set<string>([
    PERMISSIONS.WORK_ORDER_MANAGE,
    PERMISSIONS.WORK_ORDER_READ_ALL,
    PERMISSIONS.PROCEDURE_MANAGE,
    PERMISSIONS.PROCEDURE_READ,
  ]);
  return {
    userId,
    name: "Acteur modes opératoires",
    email: "modes@test.local",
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

type Fixture = {
  organizationId: string;
  userId: string;
  workOrderId: string;
  procedureId: string;
  versionId: string;
  phaseIds: Record<string, string>;
  stepIds: Record<string, string>;
};

async function createFixture(): Promise<Fixture> {
  const organizationId = randomUUID();
  const userId = randomUUID();
  const businessUnitId = randomUUID();
  const customerId = randomUUID();
  const siteId = randomUUID();
  const categoryId = randomUUID();
  const equipmentId = randomUUID();
  const workOrderId = randomUUID();
  const procedureId = randomUUID();
  const versionId = randomUUID();
  const suffix = organizationId.slice(0, 8);

  await db.insert(organizations).values({
    id: organizationId,
    name: "Organisation modes opératoires",
    slug: `modes-${organizationId}`,
  });
  await db.insert(users).values({
    id: userId,
    name: "Acteur modes opératoires",
    email: `modes-${suffix}@test.local`,
  });
  await db.insert(businessUnits).values({
    id: businessUnitId,
    organizationId,
    name: "Entité modes",
    code: `BU-${suffix}`,
  });
  await db.insert(customers).values({
    id: customerId,
    organizationId,
    businessUnitId,
    name: "Client modes",
    code: `C-${suffix}`,
  });
  await db.insert(sites).values({
    id: siteId,
    organizationId,
    businessUnitId,
    customerId,
    name: "Site modes",
    code: `S-${suffix}`,
  });
  await db.insert(equipmentCategories).values({
    id: categoryId,
    organizationId,
    name: "Catégorie modes",
    code: `CAT-${suffix}`,
    family: "Test",
  });
  await db.insert(equipment).values({
    id: equipmentId,
    organizationId,
    siteId,
    categoryId,
    internalRef: `EQ-${suffix}`,
  });
  await db.insert(procedures).values({
    id: procedureId,
    organizationId,
    reference: `PROC-MODE-${suffix}`,
    title: "Mode opératoire de test",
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
    objective: "Préparer, sécuriser et tracer l'intervention.",
    scope: "Périmètre de test.",
    prerequisites: "Documentation technique et autorisation.",
    safetyConditions: "Mise en sécurité selon procédure autorisée.",
    returnToServiceConditions: "Remise en service vérifiée.",
  });

  const phaseIds: Record<string, string> = {};
  const phases = [
    { key: "preparation", position: 1, title: "Préparation" },
    { key: "safety", position: 2, title: "Mise en sécurité" },
    { key: "execution", position: 3, title: "Exécution" },
  ] as const;
  await db.insert(procedurePhases).values(
    phases.map((phase) => {
      const id = randomUUID();
      phaseIds[phase.key] = id;
      return {
        id,
        procedureVersionId: versionId,
        phase: phase.key,
        position: phase.position,
        title: phase.title,
      };
    }),
  );

  const stepIds: Record<string, string> = {};
  const steps = [
    { key: "preparation", phase: "preparation", position: 1, title: "Préparer la zone", kind: "action" as const },
    { key: "safety", phase: "safety", position: 2, title: "Vérifier la mise en sécurité", kind: "verification" as const },
    { key: "hold", phase: "safety", position: 3, title: "Point d'arrêt sécurité", kind: "hold_point" as const },
    { key: "execution", phase: "execution", position: 4, title: "Exécuter la maintenance", kind: "control" as const },
  ];
  await db.insert(procedureSteps).values(
    steps.map((step) => {
      const id = randomUUID();
      stepIds[step.key] = id;
      return {
        id,
        procedureVersionId: versionId,
        phaseId: phaseIds[step.phase],
        position: step.position,
        title: step.title,
        controlType: "visual",
        isMandatory: true,
        stepKind: step.kind,
        isHoldPoint: step.kind === "hold_point",
      };
    }),
  );

  await db.insert(procedureRisks).values({
    id: randomUUID(),
    procedureVersionId: versionId,
    phaseId: phaseIds.preparation,
    position: 1,
    hazard: "Interaction avec un automatisme",
    severity: "high",
    probability: "medium",
    prevention: "Analyse préalable à valider par l'expert.",
  });
  await db.insert(procedureSafetyMeasures).values({
    id: randomUUID(),
    procedureVersionId: versionId,
    phaseId: phaseIds.safety,
    position: 1,
    measureType: "verification",
    description: "Vérifier l'état de sécurité avant exécution.",
    requiresAuthorization: true,
  });
  await db.insert(procedureResources).values({
    id: randomUUID(),
    procedureVersionId: versionId,
    resourceType: "document",
    label: "Documentation technique",
    mandatory: true,
  });
  await db.insert(procedureReviews).values({
    id: randomUUID(),
    procedureVersionId: versionId,
    level: "technical",
    reviewCycle: 1,
    decision: "approved",
    comment: "Revue technique de test.",
  });

  await db
    .update(procedureVersions)
    .set({ status: "published", publishedAt: new Date() })
    .where(eq(procedureVersions.id, versionId));
  await db
    .update(procedures)
    .set({ status: "published" })
    .where(eq(procedures.id, procedureId));

  await db.insert(workOrders).values({
    id: workOrderId,
    organizationId,
    businessUnitId,
    customerId,
    siteId,
    reference: `WO-MODE-${suffix}`,
    type: "preventive",
    status: "planned",
    priority: "medium",
    title: "Intervention modes opératoires",
    procedureVersionId: versionId,
  });
  await db.insert(workOrderEquipment).values({ workOrderId, equipmentId });

  return { organizationId, userId, workOrderId, procedureId, versionId, phaseIds, stepIds };
}

describe("modes opératoires — fondations", () => {
  it("génère un snapshot avec phases, points d'arrêt et arrêt bloquant", async () => {
    const fixture = await createFixture();
    const actor = actorFor(fixture.organizationId, fixture.userId);

    const result = await generateChecklistsForWorkOrder(actor, fixture.workOrderId);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.created).toBe(1);

    const [checklist] = await db
      .select({ id: checklists.id })
      .from(checklists)
      .where(eq(checklists.workOrderId, fixture.workOrderId));
    expect(checklist).toBeDefined();

    const items = await db
      .select({
        id: checklistItems.id,
        phaseKey: checklistItems.phaseKey,
        stepKind: checklistItems.stepKind,
        isHoldPoint: checklistItems.isHoldPoint,
        snapshot: checklistItems.snapshot,
      })
      .from(checklistItems)
      .where(eq(checklistItems.checklistId, checklist.id))
      .orderBy(checklistItems.position);

    expect(items.map((item) => item.phaseKey)).toEqual([
      "preparation",
      "safety",
      "safety",
      "execution",
    ]);
    expect(items.find((item) => item.isHoldPoint)?.snapshot).toMatchObject({
      phase: { key: "safety" },
      stepKind: "hold_point",
    });

    const holdPoints = await db
      .select({ id: stopPoints.id, label: stopPoints.label, blocking: stopPoints.blocking })
      .from(stopPoints)
      .where(eq(stopPoints.workOrderId, fixture.workOrderId));
    expect(holdPoints).toHaveLength(1);
    expect(holdPoints[0].blocking).toBe(true);

    const second = await generateChecklistsForWorkOrder(actor, fixture.workOrderId);
    expect(second.ok).toBe(true);
    if (!second.ok) return;
    expect(second.created).toBe(0);
    const holdPointsAfter = await db
      .select({ id: stopPoints.id })
      .from(stopPoints)
      .where(eq(stopPoints.workOrderId, fixture.workOrderId));
    expect(holdPointsAfter).toHaveLength(1);
  });

  it("bloque l'exécution tant que la préparation et la sécurité ne sont pas renseignées", async () => {
    const fixture = await createFixture();
    const actor = actorFor(fixture.organizationId, fixture.userId);
    const generation = await generateChecklistsForWorkOrder(actor, fixture.workOrderId);
    expect(generation.ok).toBe(true);

    const [checklist] = await db
      .select({ id: checklists.id })
      .from(checklists)
      .where(eq(checklists.workOrderId, fixture.workOrderId));
    const items = await db
      .select({ id: checklistItems.id, label: checklistItems.label, position: checklistItems.position })
      .from(checklistItems)
      .where(eq(checklistItems.checklistId, checklist.id))
      .orderBy(checklistItems.position);

    const preparation = items[0];
    const safety = items[1];
    const holdPoint = items[2];
    const execution = items[3];

    const firstBlockers = await getChecklistPhaseGateBlockers(checklist.id, "execution");
    expect(firstBlockers).toHaveLength(3);

    await db.insert(checklistResponses).values({
      checklistItemId: preparation.id,
      result: "conforme",
      respondedBy: actor.userId,
      respondedAt: new Date(),
    });
    expect(await getChecklistPhaseGateBlockers(checklist.id, "execution")).toHaveLength(2);

    await db.insert(checklistResponses).values({
      checklistItemId: safety.id,
      result: "conforme",
      respondedBy: actor.userId,
      respondedAt: new Date(),
    });
    expect(await getChecklistPhaseGateBlockers(checklist.id, "execution")).toHaveLength(1);

    await db.insert(checklistResponses).values({
      checklistItemId: holdPoint.id,
      result: "conforme",
      respondedBy: actor.userId,
      respondedAt: new Date(),
    });
    expect(await getChecklistPhaseGateBlockers(checklist.id, "execution")).toEqual([]);

    expect(execution).toBeDefined();
  });

  it("ne bloque pas une phase de sécurité ignorée ou non obligatoire", async () => {
    const fixture = await createFixture();
    const actor = actorFor(fixture.organizationId, fixture.userId);
    await generateChecklistsForWorkOrder(actor, fixture.workOrderId);

    const [checklist] = await db
      .select({ id: checklists.id })
      .from(checklists)
      .where(eq(checklists.workOrderId, fixture.workOrderId));

    const items = await db
      .select({ id: checklistItems.id, position: checklistItems.position })
      .from(checklistItems)
      .where(eq(checklistItems.checklistId, checklist.id))
      .orderBy(checklistItems.position);

    await db
      .update(checklistItems)
      .set({ applicabilityStatus: "skipped", isMandatory: false })
      .where(
        and(
          eq(checklistItems.checklistId, checklist.id),
          inArray(checklistItems.position, [items[1].position, items[2].position]),
        ),
      );

    expect(await getChecklistPhaseGateBlockers(checklist.id, "execution")).toHaveLength(1);

    await db.insert(checklistResponses).values({
      checklistItemId: items[0].id,
      result: "conforme",
      respondedBy: actor.userId,
      respondedAt: new Date(),
    });
    expect(await getChecklistPhaseGateBlockers(checklist.id, "execution")).toEqual([]);
  });

  it("inclut le mode opératoire dans le snapshot de rapport", async () => {
    const fixture = await createFixture();
    const actor = actorFor(fixture.organizationId, fixture.userId);
    const generation = await generateChecklistsForWorkOrder(actor, fixture.workOrderId);
    expect(generation.ok).toBe(true);

    const snapshot = await buildWorkOrderReportSnapshot(actor, fixture.workOrderId);
    expect(snapshot).not.toBeNull();
    if (!snapshot) return;

    expect(snapshot.checklists).toHaveLength(1);
    const checklist = snapshot.checklists[0];
    expect(checklist.modeOperatoire.phases).toHaveLength(3);
    expect(checklist.modeOperatoire.risks).toHaveLength(1);
    expect(checklist.modeOperatoire.safetyMeasures).toHaveLength(1);
    expect(checklist.modeOperatoire.objective).toContain("Préparer");
    expect(checklist.items[0].phaseKey).toBe("preparation");
    expect(checklist.items.some((item) => item.isHoldPoint)).toBe(true);
  });

  it("expose les phases, risques et mesures de sécurité dans l'espace d'exécution", async () => {
    const fixture = await createFixture();
    const actor = actorFor(fixture.organizationId, fixture.userId);
    await generateChecklistsForWorkOrder(actor, fixture.workOrderId);

    const workspace = await getExecutionWorkspace(actor, fixture.workOrderId);
    expect(workspace).not.toBeNull();
    if (!workspace) return;

    expect(workspace.checklists).toHaveLength(1);
    const checklist = workspace.checklists[0];
    expect(checklist.modeOperatoire.objective).toContain("Préparer");
    expect(checklist.modeOperatoire.phases).toHaveLength(3);
    expect(checklist.modeOperatoire.risks).toHaveLength(1);
    expect(checklist.modeOperatoire.safetyMeasures).toHaveLength(1);
    expect(checklist.items[0].phaseKey).toBe("preparation");
  });

  it("protège le contenu publié et les revues", async () => {
    const fixture = await createFixture();

    await expectDbFailure(
      db
        .update(procedureVersions)
        .set({ objective: "Objectif modifié après publication" })
        .where(eq(procedureVersions.id, fixture.versionId)),
      /immuable/,
    );
    await expectDbFailure(
      db
        .update(procedurePhases)
        .set({ title: "Titre modifié après publication" })
        .where(eq(procedurePhases.id, fixture.phaseIds.preparation)),
      /immuable/,
    );
    await expectDbFailure(
      db.insert(procedureRisks).values({
        procedureVersionId: fixture.versionId,
        position: 99,
        hazard: "Risque ajouté après publication",
      }),
      /immuable/,
    );
    await expectDbFailure(
      db.insert(procedureReviews).values({
        procedureVersionId: fixture.versionId,
        level: "qse",
        reviewCycle: 1,
        decision: "approved",
      }),
      /immuable/,
    );
    const [review] = await db
      .select({ id: procedureReviews.id })
      .from(procedureReviews)
      .where(eq(procedureReviews.procedureVersionId, fixture.versionId));
    await expectDbFailure(
      db
        .update(procedureReviews)
        .set({ comment: "Commentaire modifié" })
        .where(eq(procedureReviews.id, review.id)),
      /immuable/,
    );
  });

  it("laisse une version brouillon modifiable", async () => {
    const fixture = await createFixture();
    const draftId = randomUUID();
    await db.insert(procedureVersions).values({
      id: draftId,
      procedureId: fixture.procedureId,
      versionNumber: 2,
      status: "draft",
      summary: "Brouillon modifiable",
    });
    await db.insert(procedurePhases).values({
      id: randomUUID(),
      procedureVersionId: draftId,
      phase: "preparation",
      position: 1,
      title: "Préparation brouillon",
    });
    await expect(
      db
        .update(procedurePhases)
        .set({ title: "Préparation modifiée" })
        .where(eq(procedurePhases.procedureVersionId, draftId)),
    ).resolves.toBeDefined();
  });
});

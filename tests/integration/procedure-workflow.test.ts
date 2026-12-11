import { randomUUID } from "node:crypto";
import { eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createDatabase, type Database } from "@/db/client";
import {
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
  signatures,
  technicalDomains,
  users,
} from "@/db/schema";
import { PERMISSIONS } from "@/lib/permissions";
import type { Actor } from "@/server/auth/actor";
import {
  archiveProcedureVersion,
  decideQseReview,
  decideTechnicalReview,
  getProcedurePublicationBlockers,
  liftProcedureSuspension,
  ProcedureWorkflowError,
  publishProcedureVersion,
  submitProcedureForTechnicalReview,
  suspendProcedureVersion,
} from "@/server/services/procedure-workflow";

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

function actorFor(
  userId: string,
  organizationId: string,
  permissions: string[],
): Actor {
  const set = new Set(permissions);
  return {
    userId,
    name: `Acteur ${permissions.join(",")}`,
    email: `${userId}@test.local`,
    jobTitle: null,
    organizationId,
    grants: [
      {
        membershipId: randomUUID(),
        organizationId,
        businessUnitId: null,
        roleCodes: ["test"],
        permissions: set,
      },
    ],
    permissions: set,
    roleCodes: ["test"],
    siteIds: new Set(),
    isAdmin: false,
  };
}

async function expectWorkflowError(promise: Promise<unknown>, pattern: RegExp) {
  try {
    await promise;
  } catch (error) {
    expect(error).toBeInstanceOf(ProcedureWorkflowError);
    expect((error as Error).message).toMatch(pattern);
    return;
  }
  throw new Error("L'opération devait échouer.");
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
  procedureId: string;
  versionId: string;
  author: Actor;
  technical: Actor;
  qse: Actor;
  director: Actor;
};

async function createFixture(options: { complete?: boolean } = {}): Promise<Fixture> {
  const complete = options.complete ?? true;
  const organizationId = randomUUID();
  const suffix = organizationId.slice(0, 8);
  const authorId = randomUUID();
  const technicalId = randomUUID();
  const qseId = randomUUID();
  const directorId = randomUUID();
  const procedureId = randomUUID();
  const versionId = randomUUID();
  const categoryId = randomUUID();
  const domainId = randomUUID();

  await db.insert(organizations).values({
    id: organizationId,
    name: "Organisation workflow",
    slug: `wf-${organizationId}`,
  });
  await db.insert(users).values([
    { id: authorId, name: "Auteur", email: `author-${suffix}@test.local` },
    { id: technicalId, name: "Validateur technique", email: `technical-${suffix}@test.local` },
    { id: qseId, name: "Validateur QSE", email: `qse-${suffix}@test.local` },
    { id: directorId, name: "Directeur", email: `director-${suffix}@test.local` },
  ]);
  await db.insert(technicalDomains).values({
    id: domainId,
    organizationId,
    code: `DOM-${suffix}`,
    label: "Domaine workflow",
    position: 1,
  });
  await db.insert(equipmentCategories).values({
    id: categoryId,
    organizationId,
    technicalDomainId: domainId,
    name: "Catégorie workflow",
    code: `CAT-${suffix}`,
    family: "Test",
  });
  await db.insert(procedures).values({
    id: procedureId,
    organizationId,
    reference: `PROC-WF-${suffix}`,
    title: "Mode opératoire workflow",
    technicalDomainId: domainId,
    equipmentCategoryId: categoryId,
    interventionType: "preventive",
    status: "draft",
    createdBy: authorId,
  });
  await db.insert(procedureVersions).values({
    id: versionId,
    procedureId,
    versionNumber: 1,
    status: "draft",
    authorId,
    summary: "Version de workflow",
    objective: complete ? "Objectif validé." : null,
    scope: complete ? "Périmètre validé." : null,
    installationType: complete ? "Installation de test." : null,
    prerequisites: complete ? "Documentation et autorisation." : null,
    safetyConditions: complete ? "Mise en sécurité encadrée." : null,
    returnToServiceConditions: complete ? "Remise en service vérifiée." : null,
    anomalyManagement: complete ? "Anomalies selon workflow existant." : null,
  });

  const phases = [
    { key: "preparation", position: 1 },
    { key: "safety", position: 2 },
    { key: "execution", position: 3 },
    { key: "control", position: 4 },
    { key: "return_to_service", position: 5 },
  ] as const;
  const phaseIds: Record<string, string> = {};
  for (const phase of phases) {
    const id = randomUUID();
    phaseIds[phase.key] = id;
    await db.insert(procedurePhases).values({
      id,
      procedureVersionId: versionId,
      phase: phase.key,
      position: phase.position,
      title: phase.key,
    });
  }

  if (complete) {
    await db.insert(procedureSteps).values({
      procedureVersionId: versionId,
      phaseId: phaseIds.execution,
      position: 1,
      title: "Contrôle d'exécution",
      controlType: "visual",
      isMandatory: true,
      stepKind: "control",
    });
    await db.insert(procedureRisks).values({
      procedureVersionId: versionId,
      phaseId: phaseIds.preparation,
      position: 1,
      hazard: "Interaction avec un automatisme",
      severity: "high",
      probability: "medium",
    });
    await db.insert(procedureSafetyMeasures).values({
      procedureVersionId: versionId,
      phaseId: phaseIds.safety,
      position: 1,
      measureType: "verification",
      description: "Vérifier l'état de sécurité.",
      requiresAuthorization: true,
    });
    await db.insert(procedureResources).values({
      procedureVersionId: versionId,
      resourceType: "document",
      label: "Documentation technique",
      mandatory: true,
    });
  }

  return {
    organizationId,
    procedureId,
    versionId,
    author: actorFor(authorId, organizationId, [
      PERMISSIONS.PROCEDURE_AUTHOR,
      PERMISSIONS.PROCEDURE_MANAGE,
    ]),
    technical: actorFor(technicalId, organizationId, [
      PERMISSIONS.PROCEDURE_REVIEW_TECHNICAL,
    ]),
    qse: actorFor(qseId, organizationId, [PERMISSIONS.PROCEDURE_REVIEW_QSE]),
    director: actorFor(directorId, organizationId, [
      PERMISSIONS.PROCEDURE_PUBLISH,
      PERMISSIONS.PROCEDURE_SUSPEND,
    ]),
  };
}

async function getVersion(versionId: string) {
  const [version] = await db
    .select({ status: procedureVersions.status, reviewCycle: procedureVersions.reviewCycle })
    .from(procedureVersions)
    .where(eq(procedureVersions.id, versionId));
  if (!version) throw new Error("Version introuvable.");
  return version;
}

describe("workflow des modes opératoires", () => {
  it("enchaîne rédaction, revue technique, revue QSE, publication, suspension et archivage", async () => {
    const fixture = await createFixture();

    await submitProcedureForTechnicalReview(fixture.author, fixture.versionId);
    expect((await getVersion(fixture.versionId)).status).toBe("in_technical_review");

    await decideTechnicalReview(
      fixture.technical,
      fixture.versionId,
      "approved",
      "Revue technique conforme.",
    );
    expect((await getVersion(fixture.versionId)).status).toBe("in_qse_review");

    await decideQseReview(fixture.qse, fixture.versionId, "approved", "Revue QSE conforme.");
    expect((await getVersion(fixture.versionId)).status).toBe("validated");

    const reviews = await db
      .select({ level: procedureReviews.level, decision: procedureReviews.decision })
      .from(procedureReviews)
      .where(eq(procedureReviews.procedureVersionId, fixture.versionId));
    expect(reviews).toHaveLength(2);
    const evidence = await db
      .select({ id: signatures.id })
      .from(signatures)
      .where(eq(signatures.documentType, "procedure_version"));
    expect(evidence.length).toBeGreaterThanOrEqual(2);

    await publishProcedureVersion(fixture.director, fixture.versionId);
    expect((await getVersion(fixture.versionId)).status).toBe("published");

    await suspendProcedureVersion(
      fixture.director,
      fixture.versionId,
      "Suspension de test pour vérification.",
    );
    expect((await getVersion(fixture.versionId)).status).toBe("suspended");

    await liftProcedureSuspension(fixture.director, fixture.versionId);
    expect((await getVersion(fixture.versionId)).status).toBe("published");

    await archiveProcedureVersion(fixture.director, fixture.versionId);
    expect((await getVersion(fixture.versionId)).status).toBe("archived");
  });

  it("refuse la revue par l'auteur et la revue QSE par le validateur technique", async () => {
    const fixture = await createFixture();
    await submitProcedureForTechnicalReview(fixture.author, fixture.versionId);

    const authorReviewer = actorFor(fixture.author.userId, fixture.organizationId, [
      PERMISSIONS.PROCEDURE_AUTHOR,
      PERMISSIONS.PROCEDURE_REVIEW_TECHNICAL,
    ]);
    await expectWorkflowError(
      decideTechnicalReview(authorReviewer, fixture.versionId, "approved", null),
      /auteur ne peut pas/,
    );

    await decideTechnicalReview(fixture.technical, fixture.versionId, "approved", null);
    const technicalQse = actorFor(fixture.technical.userId, fixture.organizationId, [
      PERMISSIONS.PROCEDURE_REVIEW_QSE,
    ]);
    await expectWorkflowError(
      decideQseReview(technicalQse, fixture.versionId, "approved", null),
      /validateur technique ne peut pas/,
    );
  });

  it("refuse la publication par l'auteur ou par un validateur QSE", async () => {
    const fixture = await createFixture();
    await submitProcedureForTechnicalReview(fixture.author, fixture.versionId);
    await decideTechnicalReview(fixture.technical, fixture.versionId, "approved", null);
    await decideQseReview(fixture.qse, fixture.versionId, "approved", null);

    const authorPublisher = actorFor(fixture.author.userId, fixture.organizationId, [
      PERMISSIONS.PROCEDURE_AUTHOR,
      PERMISSIONS.PROCEDURE_PUBLISH,
    ]);
    await expectWorkflowError(
      publishProcedureVersion(authorPublisher, fixture.versionId),
      /auteur ne peut pas publier/,
    );

    const qsePublisher = actorFor(fixture.qse.userId, fixture.organizationId, [
      PERMISSIONS.PROCEDURE_PUBLISH,
    ]);
    await expectWorkflowError(
      publishProcedureVersion(qsePublisher, fixture.versionId),
      /distinct des validateurs/,
    );
  });

  it("demande des corrections puis incrémente le cycle de revue", async () => {
    const fixture = await createFixture();
    await submitProcedureForTechnicalReview(fixture.author, fixture.versionId);
    await decideTechnicalReview(
      fixture.technical,
      fixture.versionId,
      "rejected",
      "Compléter l'analyse des interactions.",
    );
    expect((await getVersion(fixture.versionId)).status).toBe("to_correct");
    expect((await getVersion(fixture.versionId)).reviewCycle).toBe(1);

    await submitProcedureForTechnicalReview(fixture.author, fixture.versionId);
    expect((await getVersion(fixture.versionId)).reviewCycle).toBe(2);
    await decideTechnicalReview(fixture.technical, fixture.versionId, "approved", null);
    await decideQseReview(fixture.qse, fixture.versionId, "approved", null);
    await publishProcedureVersion(fixture.director, fixture.versionId);
    expect((await getVersion(fixture.versionId)).status).toBe("published");

    const cycleRows = await db
      .select({ cycle: procedureReviews.reviewCycle, decision: procedureReviews.decision })
      .from(procedureReviews)
      .where(eq(procedureReviews.procedureVersionId, fixture.versionId));
    expect(cycleRows).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ cycle: 1, decision: "rejected" }),
        expect.objectContaining({ cycle: 2, decision: "approved" }),
      ]),
    );
  });

  it("bloque la publication d'un mode opératoire incomplet", async () => {
    const fixture = await createFixture({ complete: false });
    await submitProcedureForTechnicalReview(fixture.author, fixture.versionId);
    await decideTechnicalReview(fixture.technical, fixture.versionId, "approved", null);
    await decideQseReview(fixture.qse, fixture.versionId, "approved", null);

    const blockers = await getProcedurePublicationBlockers(fixture.versionId);
    expect(blockers).toEqual(
      expect.arrayContaining([
        expect.stringMatching(/Objectif/),
        expect.stringMatching(/Analyse des risques/),
        expect.stringMatching(/mesure de mise en sécurité/),
        expect.stringMatching(/ressource/),
        expect.stringMatching(/étape de contrôle/),
      ]),
    );
    await expectWorkflowError(
      publishProcedureVersion(fixture.director, fixture.versionId),
      /Publication impossible/,
    );
  });

  it("conserve l'immuabilité du contenu pendant la suspension", async () => {
    const fixture = await createFixture();
    await submitProcedureForTechnicalReview(fixture.author, fixture.versionId);
    await decideTechnicalReview(fixture.technical, fixture.versionId, "approved", null);
    await decideQseReview(fixture.qse, fixture.versionId, "approved", null);
    await publishProcedureVersion(fixture.director, fixture.versionId);

    await suspendProcedureVersion(
      fixture.director,
      fixture.versionId,
      "Suspension de sécurité.",
    );
    await expectDbFailure(
      db
        .update(procedureVersions)
        .set({ objective: "Objectif modifié pendant la suspension" })
        .where(eq(procedureVersions.id, fixture.versionId)),
      /immuable/,
    );
    await expect(
      db
        .update(procedureVersions)
        .set({ suspendedAt: null, suspensionReason: null })
        .where(eq(procedureVersions.id, fixture.versionId)),
    ).resolves.toBeDefined();
  });
});

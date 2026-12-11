import { createHash } from "node:crypto";
import { and, desc, eq, inArray, sql } from "drizzle-orm";
import { db } from "@/db";
import {
  procedurePhases,
  procedureResources,
  procedureReviews,
  procedureRisks,
  procedureSafetyMeasures,
  procedureSteps,
  procedureVersions,
  procedures,
  signatures,
} from "@/db/schema";
import {
  canAuthorProcedure,
  canPublishProcedure,
  canReviewQse,
  canReviewTechnical,
  canSuspendProcedure,
  PROCEDURE_PHASE_KEYS,
} from "@/lib/procedure-workflow";
import { PERMISSIONS } from "@/lib/permissions";
import type { Actor } from "@/server/auth/actor";
import { writeAuditTx } from "@/server/audit";
import {
  createNotificationsTx,
  findUsersWithPermission,
} from "@/server/services/notifications";

export class ProcedureWorkflowError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ProcedureWorkflowError";
  }
}

export type ProcedureReviewDecision = "approved" | "rejected";

type WorkflowVersion = {
  id: string;
  procedureId: string;
  organizationId: string;
  status: string;
  reviewCycle: number;
  authorId: string | null;
  validatorId: string | null;
  versionNumber: number;
  procedureReference: string;
  technicalDomainId: string | null;
  objective: string | null;
  scope: string | null;
  installationType: string | null;
  prerequisites: string | null;
  safetyConditions: string | null;
  returnToServiceConditions: string | null;
  anomalyManagement: string | null;
};

async function loadWorkflowVersion(
  actor: Actor,
  versionId: string,
): Promise<WorkflowVersion> {
  const rows = await db
    .select({
      id: procedureVersions.id,
      procedureId: procedures.id,
      organizationId: procedures.organizationId,
      status: procedureVersions.status,
      reviewCycle: procedureVersions.reviewCycle,
      authorId: procedureVersions.authorId,
      validatorId: procedureVersions.validatorId,
      versionNumber: procedureVersions.versionNumber,
      procedureReference: procedures.reference,
      technicalDomainId: procedures.technicalDomainId,
      objective: procedureVersions.objective,
      scope: procedureVersions.scope,
      installationType: procedureVersions.installationType,
      prerequisites: procedureVersions.prerequisites,
      safetyConditions: procedureVersions.safetyConditions,
      returnToServiceConditions: procedureVersions.returnToServiceConditions,
      anomalyManagement: procedureVersions.anomalyManagement,
    })
    .from(procedureVersions)
    .innerJoin(procedures, eq(procedureVersions.procedureId, procedures.id))
    .where(
      and(
        eq(procedureVersions.id, versionId),
        eq(procedures.organizationId, actor.organizationId),
      ),
    )
    .limit(1);

  const version = rows[0];
  if (!version) throw new ProcedureWorkflowError("Version de procédure introuvable.");
  return version;
}

function requireStatus(version: WorkflowVersion, allowed: readonly string[], message: string): void {
  if (!allowed.includes(version.status)) throw new ProcedureWorkflowError(message);
}

function requireComment(decision: ProcedureReviewDecision, comment: string | null): void {
  if (decision === "rejected" && !comment?.trim()) {
    throw new ProcedureWorkflowError("Un motif est requis pour refuser une revue.");
  }
}

function evidenceHash(parts: string[]): string {
  return createHash("sha256").update(parts.join(":")).digest("hex");
}

async function insertReview(
  tx: Parameters<Parameters<typeof db.transaction>[0]>[0],
  {
    actor,
    version,
    level,
    decision,
    comment,
  }: {
    actor: Actor;
    version: WorkflowVersion;
    level: "technical" | "qse";
    decision: ProcedureReviewDecision;
    comment: string | null;
  },
): Promise<string> {
  const decidedAt = new Date();
  const hash = evidenceHash([
    version.id,
    level,
    String(version.reviewCycle),
    actor.userId,
    decision,
    decidedAt.toISOString(),
    comment ?? "",
  ]);

  const [signature] = await tx
    .insert(signatures)
    .values({
      signerId: actor.userId,
      signerName: actor.name,
      signerRole: actor.roleCodes.join(", ") || "procedure",
      signedAt: decidedAt,
      documentType: "procedure_version",
      documentId: version.id,
      documentVersion: version.versionNumber,
      decision,
      comment: comment ?? `Revue ${level} du mode opératoire.`,
      evidenceHash: hash,
    })
    .returning({ id: signatures.id });

  await tx.insert(procedureReviews).values({
    procedureVersionId: version.id,
    level,
    reviewCycle: version.reviewCycle,
    reviewerId: actor.userId,
    decision,
    comment: comment ?? null,
    decidedAt,
    signatureId: signature.id,
  });

  return signature.id;
}

export async function submitProcedureForTechnicalReview(
  actor: Actor,
  versionId: string,
): Promise<void> {
  if (!canAuthorProcedure(actor)) {
    throw new ProcedureWorkflowError("Vous n'êtes pas autorisé à soumettre ce mode opératoire.");
  }
  const version = await loadWorkflowVersion(actor, versionId);
  requireStatus(
    version,
    ["draft", "to_correct"],
    "Seul un brouillon ou une version à corriger peut être soumis à la revue technique.",
  );

  const nextCycle = version.status === "to_correct" ? version.reviewCycle + 1 : version.reviewCycle;
  const technicalReviewers = await findUsersWithPermission(
    actor.organizationId,
    PERMISSIONS.PROCEDURE_REVIEW_TECHNICAL,
  );

  await db.transaction(async (tx) => {
    const [updated] = await tx
      .update(procedureVersions)
      .set({
        status: "in_technical_review",
        reviewCycle: nextCycle,
        updatedAt: new Date(),
      })
      .where(
        and(
          eq(procedureVersions.id, versionId),
          inArray(procedureVersions.status, ["draft", "to_correct"]),
        ),
      )
      .returning({ id: procedureVersions.id });
    if (!updated) throw new ProcedureWorkflowError("Le statut a changé ; rechargez la page.");

    await writeAuditTx(tx, {
      organizationId: actor.organizationId,
      actorId: actor.userId,
      action: "update",
      entityType: "procedure_version",
      entityId: versionId,
      before: { status: version.status, reviewCycle: version.reviewCycle },
      after: { status: "in_technical_review", reviewCycle: nextCycle },
    });

    await createNotificationsTx(tx, {
      userIds: technicalReviewers.filter((id) => id !== actor.userId),
      type: "procedure_review_technical",
      title: `Revue technique requise — ${version.procedureReference} v${version.versionNumber}`,
      body: `${actor.name} a soumis le mode opératoire à la revue technique.`,
      entityType: "procedure_version",
      entityId: versionId,
    });
  });
}

export async function decideTechnicalReview(
  actor: Actor,
  versionId: string,
  decision: ProcedureReviewDecision,
  comment: string | null,
): Promise<void> {
  if (!canReviewTechnical(actor)) {
    throw new ProcedureWorkflowError("Vous n'êtes pas autorisé à effectuer la revue technique.");
  }
  const version = await loadWorkflowVersion(actor, versionId);
  requireStatus(
    version,
    ["in_technical_review", "in_review"],
    "Cette version n'est pas en revue technique.",
  );
  if (version.authorId === actor.userId) {
    throw new ProcedureWorkflowError("L'auteur ne peut pas effectuer la revue technique de sa propre version.");
  }
  requireComment(decision, comment);

  const nextStatus = decision === "approved" ? "in_qse_review" : "to_correct";
  const qseReviewers = await findUsersWithPermission(
    actor.organizationId,
    PERMISSIONS.PROCEDURE_REVIEW_QSE,
  );

  await db.transaction(async (tx) => {
    const [updated] = await tx
      .update(procedureVersions)
      .set({ status: nextStatus, updatedAt: new Date() })
      .where(
        and(
          eq(procedureVersions.id, versionId),
          inArray(procedureVersions.status, ["in_technical_review", "in_review"]),
        ),
      )
      .returning({ id: procedureVersions.id });
    if (!updated) throw new ProcedureWorkflowError("Le statut a changé ; rechargez la page.");

    await insertReview(tx, { actor, version, level: "technical", decision, comment });
    await writeAuditTx(tx, {
      organizationId: actor.organizationId,
      actorId: actor.userId,
      action: "validate",
      entityType: "procedure_version",
      entityId: versionId,
      before: { status: version.status },
      after: { status: nextStatus, level: "technical", decision, comment },
    });

    if (decision === "approved") {
      await createNotificationsTx(tx, {
        userIds: qseReviewers.filter((id) => id !== actor.userId),
        type: "procedure_review_qse",
        title: `Revue QSE requise — ${version.procedureReference} v${version.versionNumber}`,
        body: `${actor.name} a approuvé la revue technique.`,
        entityType: "procedure_version",
        entityId: versionId,
      });
    } else if (version.authorId) {
      await createNotificationsTx(tx, {
        userIds: [version.authorId],
        type: "procedure_review_rejected",
        title: `Corrections demandées — ${version.procedureReference} v${version.versionNumber}`,
        body: `Revue technique refusée : ${comment ?? "motif non précisé"}.`,
        entityType: "procedure_version",
        entityId: versionId,
      });
    }
  });
}

export async function decideQseReview(
  actor: Actor,
  versionId: string,
  decision: ProcedureReviewDecision,
  comment: string | null,
): Promise<void> {
  if (!canReviewQse(actor)) {
    throw new ProcedureWorkflowError("Vous n'êtes pas autorisé à effectuer la revue QSE.");
  }
  const version = await loadWorkflowVersion(actor, versionId);
  requireStatus(version, ["in_qse_review"], "Cette version n'est pas en revue QSE.");
  if (version.authorId === actor.userId) {
    throw new ProcedureWorkflowError("L'auteur ne peut pas effectuer la revue QSE de sa propre version.");
  }
  const technical = await findReview(version.id, "technical", version.reviewCycle);
  if (!technical || technical.decision !== "approved") {
    throw new ProcedureWorkflowError("La revue technique doit être approuvée avant la revue QSE.");
  }
  if (technical.reviewerId === actor.userId) {
    throw new ProcedureWorkflowError("Le validateur technique ne peut pas effectuer la revue QSE.");
  }
  requireComment(decision, comment);

  const nextStatus = decision === "approved" ? "validated" : "to_correct";
  const now = new Date();
  const publishers = await findUsersWithPermission(
    actor.organizationId,
    PERMISSIONS.PROCEDURE_PUBLISH,
  );

  await db.transaction(async (tx) => {
    const [updated] = await tx
      .update(procedureVersions)
      .set({
        status: nextStatus,
        validatedAt: decision === "approved" ? now : null,
        validatorId: decision === "approved" ? actor.userId : version.validatorId,
        updatedAt: now,
      })
      .where(
        and(eq(procedureVersions.id, versionId), eq(procedureVersions.status, "in_qse_review")),
      )
      .returning({ id: procedureVersions.id });
    if (!updated) throw new ProcedureWorkflowError("Le statut a changé ; rechargez la page.");

    await insertReview(tx, { actor, version, level: "qse", decision, comment });
    await writeAuditTx(tx, {
      organizationId: actor.organizationId,
      actorId: actor.userId,
      action: "validate",
      entityType: "procedure_version",
      entityId: versionId,
      before: { status: version.status },
      after: { status: nextStatus, level: "qse", decision, comment },
    });

    if (decision === "approved") {
      const recipients = [...publishers, version.authorId ?? ""].filter(
        (id): id is string => Boolean(id) && id !== actor.userId,
      );
      await createNotificationsTx(tx, {
        userIds: recipients,
        type: "procedure_publish_ready",
        title: `Mode opératoire validé — ${version.procedureReference} v${version.versionNumber}`,
        body: `${actor.name} a approuvé la revue QSE. La publication est possible.`,
        entityType: "procedure_version",
        entityId: versionId,
      });
    } else if (version.authorId) {
      await createNotificationsTx(tx, {
        userIds: [version.authorId],
        type: "procedure_review_rejected",
        title: `Corrections demandées — ${version.procedureReference} v${version.versionNumber}`,
        body: `Revue QSE refusée : ${comment ?? "motif non précisé"}.`,
        entityType: "procedure_version",
        entityId: versionId,
      });
    }
  });
}

async function findReview(
  versionId: string,
  level: "technical" | "qse",
  reviewCycle: number,
): Promise<{ id: string; decision: string; reviewerId: string | null } | undefined> {
  const rows = await db
    .select({
      id: procedureReviews.id,
      decision: procedureReviews.decision,
      reviewerId: procedureReviews.reviewerId,
    })
    .from(procedureReviews)
    .where(
      and(
        eq(procedureReviews.procedureVersionId, versionId),
        eq(procedureReviews.level, level),
        eq(procedureReviews.reviewCycle, reviewCycle),
      ),
    )
    .orderBy(desc(procedureReviews.decidedAt))
    .limit(1);
  return rows[0];
}

export async function getProcedurePublicationBlockers(
  versionId: string,
): Promise<string[]> {
  const versionRows = await db
    .select({
      id: procedureVersions.id,
      procedureId: procedures.id,
      reviewCycle: procedureVersions.reviewCycle,
      technicalDomainId: procedures.technicalDomainId,
      objective: procedureVersions.objective,
      scope: procedureVersions.scope,
      installationType: procedureVersions.installationType,
      prerequisites: procedureVersions.prerequisites,
      safetyConditions: procedureVersions.safetyConditions,
      returnToServiceConditions: procedureVersions.returnToServiceConditions,
      anomalyManagement: procedureVersions.anomalyManagement,
    })
    .from(procedureVersions)
    .innerJoin(procedures, eq(procedureVersions.procedureId, procedures.id))
    .where(eq(procedureVersions.id, versionId))
    .limit(1);

  const version = versionRows[0];
  if (!version) return ["Version de procédure introuvable."];

  const [phases, steps, riskCount, safetyCount, resourceCount, technical, qse] =
    await Promise.all([
      db
        .select({ phase: procedurePhases.phase })
        .from(procedurePhases)
        .where(eq(procedurePhases.procedureVersionId, versionId)),
      db
        .select({
          id: procedureSteps.id,
          phaseId: procedureSteps.phaseId,
          stepKind: procedureSteps.stepKind,
        })
        .from(procedureSteps)
        .where(eq(procedureSteps.procedureVersionId, versionId)),
      db
        .select({ count: sql<number>`count(*)::int` })
        .from(procedureRisks)
        .where(eq(procedureRisks.procedureVersionId, versionId)),
      db
        .select({ count: sql<number>`count(*)::int` })
        .from(procedureSafetyMeasures)
        .where(eq(procedureSafetyMeasures.procedureVersionId, versionId)),
      db
        .select({ count: sql<number>`count(*)::int` })
        .from(procedureResources)
        .where(eq(procedureResources.procedureVersionId, versionId)),
      findReview(versionId, "technical", version.reviewCycle),
      findReview(versionId, "qse", version.reviewCycle),
    ]);

  const blockers: string[] = [];
  const requiredText: Array<[string | null, string]> = [
    [version.objective, "Objectif non renseigné."],
    [version.scope, "Périmètre non renseigné."],
    [version.installationType, "Type d'installation non renseigné."],
    [version.prerequisites, "Prérequis non renseignés."],
    [version.safetyConditions, "Conditions de mise en sécurité non renseignées."],
    [version.returnToServiceConditions, "Conditions de remise en service non renseignées."],
    [version.anomalyManagement, "Gestion des anomalies non renseignée."],
  ];
  for (const [value, message] of requiredText) {
    if (!value?.trim()) blockers.push(message);
  }
  if (!version.technicalDomainId) blockers.push("Domaine technique non renseigné.");

  const phaseSet = new Set(phases.map((phase) => phase.phase));
  for (const phase of PROCEDURE_PHASE_KEYS) {
    if (!phaseSet.has(phase)) blockers.push(`Phase manquante : ${phase}.`);
  }
  if (steps.length === 0) blockers.push("Aucune étape de mode opératoire.");
  if (steps.some((step) => !step.phaseId)) blockers.push("Toutes les étapes doivent être rattachées à une phase.");
  if (!steps.some((step) => step.stepKind === "control")) {
    blockers.push("Au moins une étape de contrôle est requise.");
  }
  if ((riskCount[0]?.count ?? 0) === 0) blockers.push("Analyse des risques absente.");
  if ((safetyCount[0]?.count ?? 0) === 0) blockers.push("Aucune mesure de mise en sécurité.");
  if ((resourceCount[0]?.count ?? 0) === 0) blockers.push("Aucune ressource ou prérequis renseigné.");
  if (!technical || technical.decision !== "approved") {
    blockers.push("Revue technique approuvée absente pour le cycle courant.");
  }
  if (!qse || qse.decision !== "approved") {
    blockers.push("Revue QSE approuvée absente pour le cycle courant.");
  }

  return blockers;
}

export async function publishProcedureVersion(
  actor: Actor,
  versionId: string,
): Promise<void> {
  if (!canPublishProcedure(actor)) {
    throw new ProcedureWorkflowError("Vous n'êtes pas autorisé à publier un mode opératoire.");
  }
  const version = await loadWorkflowVersion(actor, versionId);
  requireStatus(version, ["validated"], "Seule une version validée peut être publiée.");
  if (version.authorId === actor.userId) {
    throw new ProcedureWorkflowError("L'auteur ne peut pas publier seul sa propre version.");
  }
  const technical = await findReview(version.id, "technical", version.reviewCycle);
  const qse = await findReview(version.id, "qse", version.reviewCycle);
  if (technical?.reviewerId === actor.userId || qse?.reviewerId === actor.userId) {
    throw new ProcedureWorkflowError("Le diffuseur doit être distinct des validateurs technique et QSE.");
  }

  const blockers = await getProcedurePublicationBlockers(versionId);
  if (blockers.length > 0) {
    throw new ProcedureWorkflowError(
      `Publication impossible : ${blockers.join(" · ")}`,
    );
  }

  const now = new Date();
  await db.transaction(async (tx) => {
    await tx
      .update(procedureVersions)
      .set({ status: "archived", archivedAt: now, updatedAt: now })
      .where(
        and(
          eq(procedureVersions.procedureId, version.procedureId),
          inArray(procedureVersions.status, ["published", "suspended"]),
        ),
      );

    const [updated] = await tx
      .update(procedureVersions)
      .set({ status: "published", publishedAt: now, updatedAt: now })
      .where(and(eq(procedureVersions.id, versionId), eq(procedureVersions.status, "validated")))
      .returning({ id: procedureVersions.id });
    if (!updated) throw new ProcedureWorkflowError("Le statut a changé ; rechargez la page.");

    await tx
      .update(procedures)
      .set({ status: "published", updatedAt: now })
      .where(eq(procedures.id, version.procedureId));

    await writeAuditTx(tx, {
      organizationId: actor.organizationId,
      actorId: actor.userId,
      action: "validate",
      entityType: "procedure_version",
      entityId: versionId,
      before: { status: version.status },
      after: { status: "published", reviewCycle: version.reviewCycle },
    });

    const recipients = [version.authorId, technical?.reviewerId, qse?.reviewerId].filter(
      (id): id is string => Boolean(id) && id !== actor.userId,
    );
    await createNotificationsTx(tx, {
      userIds: recipients,
      type: "procedure_published",
      title: `Mode opératoire publié — ${version.procedureReference} v${version.versionNumber}`,
      body: `${actor.name} a publié le mode opératoire validé.`,
      entityType: "procedure_version",
      entityId: versionId,
    });
  });
}

export async function suspendProcedureVersion(
  actor: Actor,
  versionId: string,
  reason: string,
): Promise<void> {
  if (!canSuspendProcedure(actor)) {
    throw new ProcedureWorkflowError("Vous n'êtes pas autorisé à suspendre un mode opératoire.");
  }
  const version = await loadWorkflowVersion(actor, versionId);
  requireStatus(version, ["published"], "Seule une version publiée peut être suspendue.");
  if (reason.trim().length < 5) {
    throw new ProcedureWorkflowError("Un motif de suspension est requis.");
  }

  const now = new Date();
  await db.transaction(async (tx) => {
    const [updated] = await tx
      .update(procedureVersions)
      .set({
        status: "suspended",
        suspendedAt: now,
        suspensionReason: reason.trim(),
        updatedAt: now,
      })
      .where(and(eq(procedureVersions.id, versionId), eq(procedureVersions.status, "published")))
      .returning({ id: procedureVersions.id });
    if (!updated) throw new ProcedureWorkflowError("Le statut a changé ; rechargez la page.");

    await tx
      .update(procedures)
      .set({ status: "suspended", updatedAt: now })
      .where(eq(procedures.id, version.procedureId));

    await writeAuditTx(tx, {
      organizationId: actor.organizationId,
      actorId: actor.userId,
      action: "authorize",
      entityType: "procedure_version",
      entityId: versionId,
      before: { status: version.status },
      after: { status: "suspended", reason: reason.trim() },
    });
    if (version.authorId) {
      await createNotificationsTx(tx, {
        userIds: [version.authorId],
        type: "procedure_suspended",
        title: `Mode opératoire suspendu — ${version.procedureReference} v${version.versionNumber}`,
        body: `Suspension motivée : ${reason.trim()}`,
        entityType: "procedure_version",
        entityId: versionId,
      });
    }
  });
}

export async function liftProcedureSuspension(
  actor: Actor,
  versionId: string,
): Promise<void> {
  if (!canPublishProcedure(actor) && !canSuspendProcedure(actor)) {
    throw new ProcedureWorkflowError("Vous n'êtes pas autorisé à remettre en service ce mode opératoire.");
  }
  const version = await loadWorkflowVersion(actor, versionId);
  requireStatus(version, ["suspended"], "Cette version n'est pas suspendue.");

  const now = new Date();
  await db.transaction(async (tx) => {
    const [updated] = await tx
      .update(procedureVersions)
      .set({
        status: "published",
        suspendedAt: null,
        suspensionReason: null,
        updatedAt: now,
      })
      .where(and(eq(procedureVersions.id, versionId), eq(procedureVersions.status, "suspended")))
      .returning({ id: procedureVersions.id });
    if (!updated) throw new ProcedureWorkflowError("Le statut a changé ; rechargez la page.");

    await tx
      .update(procedures)
      .set({ status: "published", updatedAt: now })
      .where(eq(procedures.id, version.procedureId));

    await writeAuditTx(tx, {
      organizationId: actor.organizationId,
      actorId: actor.userId,
      action: "authorize",
      entityType: "procedure_version",
      entityId: versionId,
      before: { status: version.status },
      after: { status: "published" },
    });
    if (version.authorId) {
      await createNotificationsTx(tx, {
        userIds: [version.authorId],
        type: "procedure_resumed",
        title: `Mode opératoire remis en service — ${version.procedureReference} v${version.versionNumber}`,
        body: `${actor.name} a levé la suspension.`,
        entityType: "procedure_version",
        entityId: versionId,
      });
    }
  });
}

export async function archiveProcedureVersion(
  actor: Actor,
  versionId: string,
): Promise<void> {
  if (!canPublishProcedure(actor)) {
    throw new ProcedureWorkflowError("Vous n'êtes pas autorisé à archiver un mode opératoire.");
  }
  const version = await loadWorkflowVersion(actor, versionId);
  requireStatus(version, ["published", "suspended"], "Seule une version publiée ou suspendue peut être archivée.");

  const now = new Date();
  await db.transaction(async (tx) => {
    const [updated] = await tx
      .update(procedureVersions)
      .set({ status: "archived", archivedAt: now, updatedAt: now })
      .where(
        and(
          eq(procedureVersions.id, versionId),
          inArray(procedureVersions.status, ["published", "suspended"]),
        ),
      )
      .returning({ id: procedureVersions.id });
    if (!updated) throw new ProcedureWorkflowError("Le statut a changé ; rechargez la page.");

    await tx
      .update(procedures)
      .set({ status: "archived", updatedAt: now })
      .where(eq(procedures.id, version.procedureId));

    await writeAuditTx(tx, {
      organizationId: actor.organizationId,
      actorId: actor.userId,
      action: "update",
      entityType: "procedure_version",
      entityId: versionId,
      before: { status: version.status },
      after: { status: "archived" },
    });
    if (version.authorId) {
      await createNotificationsTx(tx, {
        userIds: [version.authorId],
        type: "procedure_archived",
        title: `Mode opératoire archivé — ${version.procedureReference} v${version.versionNumber}`,
        body: `${actor.name} a archivé le mode opératoire.`,
        entityType: "procedure_version",
        entityId: versionId,
      });
    }
  });
}

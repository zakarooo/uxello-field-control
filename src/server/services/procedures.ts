import { and, desc, eq, inArray, sql } from "drizzle-orm";
import { db } from "@/db";
import {
  attachments,
  checklistItems,
  checklists,
  equipment,
  equipmentCategories,
  procedureDocuments,
  procedurePhases,
  procedureRequests,
  procedureResources,
  procedureReviews,
  procedureRisks,
  procedureSafetyMeasures,
  procedureSteps,
  procedureVersions,
  procedures,
  stopPoints,
  technicalDomains,
  users,
  workOrderEquipment,
  workOrders,
} from "@/db/schema";
import { PERMISSIONS } from "@/lib/permissions";
import { can } from "@/server/auth/actor";
import type { Actor } from "@/server/auth/actor";
import { getVisibleSiteIds } from "@/server/auth/scope";
import {
  buildCommentTemplates,
  conditionLabel,
  evaluateCondition,
  parseConditionRule,
} from "@/lib/checklist-rules";

export type ProcedureListItem = {
  id: string;
  reference: string;
  title: string;
  status: string;
  interventionType: string;
  categoryName: string | null;
  publishedVersion: number | null;
  versionCount: number;
  updatedAt: Date;
};

export async function getProcedureList(actor: Actor): Promise<ProcedureListItem[]> {
  const rows = await db
    .select({
      id: procedures.id,
      reference: procedures.reference,
      title: procedures.title,
      status: procedures.status,
      interventionType: procedures.interventionType,
      categoryName: equipmentCategories.name,
      updatedAt: procedures.updatedAt,
      versionCount: sql<number>`(select count(*)::int from procedure_versions pv where pv.procedure_id = ${procedures.id})`,
      publishedVersion: sql<number | null>`(select max(pv.version_number)::int from procedure_versions pv where pv.procedure_id = ${procedures.id} and pv.status = 'published')`,
    })
    .from(procedures)
    .leftJoin(equipmentCategories, eq(procedures.equipmentCategoryId, equipmentCategories.id))
    .where(eq(procedures.organizationId, actor.organizationId))
    .orderBy(procedures.reference);

  return rows;
}

export type ProcedureDetail = {
  procedure: {
    id: string;
    reference: string;
    title: string;
    status: string;
    interventionType: string;
    equipmentCategoryId: string | null;
    technicalDomainId: string | null;
    technicalDomainName: string | null;
    categoryName: string | null;
    createdAt: Date;
    updatedAt: Date;
  };
  versions: Array<{
    id: string;
    versionNumber: number;
    status: string;
    applicationDate: string | null;
    summary: string | null;
    publishedAt: Date | null;
    createdAt: Date;
    authorName: string | null;
    validatorName: string | null;
    stepCount: number;
  }>;
};

export async function getProcedureDetail(
  actor: Actor,
  procedureId: string,
): Promise<ProcedureDetail | null> {
  const procedureRows = await db
    .select({
      id: procedures.id,
      reference: procedures.reference,
      title: procedures.title,
      status: procedures.status,
      interventionType: procedures.interventionType,
      equipmentCategoryId: procedures.equipmentCategoryId,
      technicalDomainId: procedures.technicalDomainId,
      technicalDomainName: technicalDomains.label,
      categoryName: equipmentCategories.name,
      createdAt: procedures.createdAt,
      updatedAt: procedures.updatedAt,
    })
    .from(procedures)
    .leftJoin(equipmentCategories, eq(procedures.equipmentCategoryId, equipmentCategories.id))
    .leftJoin(technicalDomains, eq(procedures.technicalDomainId, technicalDomains.id))
    .where(and(eq(procedures.id, procedureId), eq(procedures.organizationId, actor.organizationId)))
    .limit(1);

  const procedure = procedureRows[0];
  if (!procedure) return null;

  const versionRows = await db
    .select({
      id: procedureVersions.id,
      versionNumber: procedureVersions.versionNumber,
      status: procedureVersions.status,
      applicationDate: procedureVersions.applicationDate,
      summary: procedureVersions.summary,
      publishedAt: procedureVersions.publishedAt,
      createdAt: procedureVersions.createdAt,
      authorName: users.name,
      validatorName: sql<string | null>`(select u.name from users u where u.id = ${procedureVersions.validatorId})`,
      stepCount: sql<number>`(select count(*)::int from procedure_steps ps where ps.procedure_version_id = ${procedureVersions.id})`,
    })
    .from(procedureVersions)
    .leftJoin(users, eq(procedureVersions.authorId, users.id))
    .where(eq(procedureVersions.procedureId, procedureId))
    .orderBy(desc(procedureVersions.versionNumber));

  return { procedure, versions: versionRows };
}

export type ProcedureVersionDetail = {
  version: {
    id: string;
    procedureId: string;
    procedureReference: string;
    procedureTitle: string;
    versionNumber: number;
    status: string;
    reviewCycle: number;
    summary: string | null;
    applicationDate: string | null;
    publishedAt: Date | null;
    archivedAt: Date | null;
    createdAt: Date;
    authorId: string | null;
    authorName: string | null;
    validatorName: string | null;
    categoryName: string | null;
    technicalDomainLabel: string | null;
    objective: string | null;
    scope: string | null;
    installationType: string | null;
    prerequisites: string | null;
    safetyConditions: string | null;
    returnToServiceConditions: string | null;
    anomalyManagement: string | null;
    changeReason: string | null;
    validatedAt: Date | null;
    suspendedAt: Date | null;
    suspensionReason: string | null;
  };
  steps: Array<{
    id: string;
    position: number;
    title: string;
    description: string | null;
    criteria: string | null;
    controlType: string;
    isMandatory: boolean;
    requiresMeasurement: boolean;
    measurementUnit: string | null;
    requiresPhoto: boolean;
    requiresSignature: boolean;
    conditionRule: Record<string, unknown> | null;
    conditionLabel: string | null;
    commentTemplates: Record<string, string> | null;
    phaseId: string | null;
    stepKind: string;
    isHoldPoint: boolean;
    measurementThresholdId: string | null;
  }>;
  phases: Array<{
    id: string;
    phase: string;
    position: number;
    title: string;
    description: string | null;
    objective: string | null;
  }>;
  risks: Array<{
    id: string;
    phaseId: string | null;
    equipmentRef: string | null;
    position: number;
    hazard: string;
    cause: string | null;
    consequence: string | null;
    severity: string;
    probability: string;
    prevention: string | null;
    compensatingMeasure: string | null;
    residualRisk: string | null;
    sourceDocument: string | null;
  }>;
  safetyMeasures: Array<{
    id: string;
    phaseId: string | null;
    linkedRiskId: string | null;
    position: number;
    measureType: string;
    description: string;
    requiresAuthorization: boolean;
    verification: string | null;
    restoration: string | null;
  }>;
  resources: Array<{
    id: string;
    resourceType: string;
    label: string;
    reference: string | null;
    mandatory: boolean;
    notes: string | null;
  }>;
  reviews: Array<{
    id: string;
    level: string;
    reviewCycle: number;
    reviewerId: string | null;
    reviewerName: string | null;
    decision: string;
    comment: string | null;
    decidedAt: Date;
    signatureId: string | null;
  }>;
  documents: Array<{
    id: string;
    attachmentId: string;
    title: string;
    documentType: string;
    fileName: string;
    mimeType: string;
    sizeBytes: number;
    createdAt: Date;
  }>;
};

export async function getProcedureVersionDetail(
  actor: Actor,
  procedureId: string,
  versionId: string,
): Promise<ProcedureVersionDetail | null> {
  const rows = await db
    .select({
      id: procedureVersions.id,
      procedureId: procedures.id,
      procedureReference: procedures.reference,
      procedureTitle: procedures.title,
      versionNumber: procedureVersions.versionNumber,
      status: procedureVersions.status,
      reviewCycle: procedureVersions.reviewCycle,
      summary: procedureVersions.summary,
      applicationDate: procedureVersions.applicationDate,
      publishedAt: procedureVersions.publishedAt,
      archivedAt: procedureVersions.archivedAt,
      createdAt: procedureVersions.createdAt,
      authorId: procedureVersions.authorId,
      authorName: users.name,
      validatorName: sql<string | null>`(select u.name from users u where u.id = ${procedureVersions.validatorId})`,
      categoryName: equipmentCategories.name,
      technicalDomainLabel: technicalDomains.label,
      objective: procedureVersions.objective,
      scope: procedureVersions.scope,
      installationType: procedureVersions.installationType,
      prerequisites: procedureVersions.prerequisites,
      safetyConditions: procedureVersions.safetyConditions,
      returnToServiceConditions: procedureVersions.returnToServiceConditions,
      anomalyManagement: procedureVersions.anomalyManagement,
      changeReason: procedureVersions.changeReason,
      validatedAt: procedureVersions.validatedAt,
      suspendedAt: procedureVersions.suspendedAt,
      suspensionReason: procedureVersions.suspensionReason,
    })
    .from(procedureVersions)
    .innerJoin(procedures, eq(procedureVersions.procedureId, procedures.id))
    .leftJoin(users, eq(procedureVersions.authorId, users.id))
    .leftJoin(equipmentCategories, eq(procedures.equipmentCategoryId, equipmentCategories.id))
    .leftJoin(technicalDomains, eq(procedures.technicalDomainId, technicalDomains.id))
    .where(
      and(
        eq(procedureVersions.id, versionId),
        eq(procedureVersions.procedureId, procedureId),
        eq(procedures.organizationId, actor.organizationId),
      ),
    )
    .limit(1);

  const version = rows[0];
  if (!version) return null;

  const [steps, phases, risks, safetyMeasures, resources, reviews, documents] =
    await Promise.all([
      db
        .select({
          id: procedureSteps.id,
          position: procedureSteps.position,
          title: procedureSteps.title,
          description: procedureSteps.description,
          criteria: procedureSteps.criteria,
          controlType: procedureSteps.controlType,
          isMandatory: procedureSteps.isMandatory,
          requiresMeasurement: procedureSteps.requiresMeasurement,
          measurementUnit: procedureSteps.measurementUnit,
          requiresPhoto: procedureSteps.requiresPhoto,
          requiresSignature: procedureSteps.requiresSignature,
          conditionRule: procedureSteps.conditionRule,
          conditionLabel: procedureSteps.conditionLabel,
          commentTemplates: procedureSteps.commentTemplates,
          phaseId: procedureSteps.phaseId,
          stepKind: procedureSteps.stepKind,
          isHoldPoint: procedureSteps.isHoldPoint,
          measurementThresholdId: procedureSteps.measurementThresholdId,
        })
        .from(procedureSteps)
        .where(eq(procedureSteps.procedureVersionId, versionId))
        .orderBy(procedureSteps.position),
      db
        .select({
          id: procedurePhases.id,
          phase: procedurePhases.phase,
          position: procedurePhases.position,
          title: procedurePhases.title,
          description: procedurePhases.description,
          objective: procedurePhases.objective,
        })
        .from(procedurePhases)
        .where(eq(procedurePhases.procedureVersionId, versionId))
        .orderBy(procedurePhases.position),
      db
        .select({
          id: procedureRisks.id,
          phaseId: procedureRisks.phaseId,
          equipmentRef: equipment.internalRef,
          position: procedureRisks.position,
          hazard: procedureRisks.hazard,
          cause: procedureRisks.cause,
          consequence: procedureRisks.consequence,
          severity: procedureRisks.severity,
          probability: procedureRisks.probability,
          prevention: procedureRisks.prevention,
          compensatingMeasure: procedureRisks.compensatingMeasure,
          residualRisk: procedureRisks.residualRisk,
          sourceDocument: procedureRisks.sourceDocument,
        })
        .from(procedureRisks)
        .leftJoin(equipment, eq(procedureRisks.equipmentId, equipment.id))
        .where(eq(procedureRisks.procedureVersionId, versionId))
        .orderBy(procedureRisks.position),
      db
        .select({
          id: procedureSafetyMeasures.id,
          phaseId: procedureSafetyMeasures.phaseId,
          linkedRiskId: procedureSafetyMeasures.linkedRiskId,
          position: procedureSafetyMeasures.position,
          measureType: procedureSafetyMeasures.measureType,
          description: procedureSafetyMeasures.description,
          requiresAuthorization: procedureSafetyMeasures.requiresAuthorization,
          verification: procedureSafetyMeasures.verification,
          restoration: procedureSafetyMeasures.restoration,
        })
        .from(procedureSafetyMeasures)
        .where(eq(procedureSafetyMeasures.procedureVersionId, versionId))
        .orderBy(procedureSafetyMeasures.position),
      db
        .select({
          id: procedureResources.id,
          resourceType: procedureResources.resourceType,
          label: procedureResources.label,
          reference: procedureResources.reference,
          mandatory: procedureResources.mandatory,
          notes: procedureResources.notes,
        })
        .from(procedureResources)
        .where(eq(procedureResources.procedureVersionId, versionId))
        .orderBy(procedureResources.resourceType, procedureResources.label),
      db
        .select({
          id: procedureReviews.id,
          level: procedureReviews.level,
          reviewCycle: procedureReviews.reviewCycle,
          reviewerId: procedureReviews.reviewerId,
          reviewerName: users.name,
          decision: procedureReviews.decision,
          comment: procedureReviews.comment,
          decidedAt: procedureReviews.decidedAt,
          signatureId: procedureReviews.signatureId,
        })
        .from(procedureReviews)
        .leftJoin(users, eq(procedureReviews.reviewerId, users.id))
        .where(eq(procedureReviews.procedureVersionId, versionId))
        .orderBy(desc(procedureReviews.decidedAt)),
      db
        .select({
          id: procedureDocuments.id,
          attachmentId: attachments.id,
          title: procedureDocuments.title,
          documentType: procedureDocuments.documentType,
          fileName: attachments.fileName,
          mimeType: attachments.mimeType,
          sizeBytes: attachments.sizeBytes,
          createdAt: attachments.createdAt,
        })
        .from(procedureDocuments)
        .innerJoin(attachments, eq(procedureDocuments.attachmentId, attachments.id))
        .where(eq(procedureDocuments.procedureVersionId, versionId))
        .orderBy(desc(attachments.createdAt)),
    ]);

  return { version, steps, phases, risks, safetyMeasures, resources, reviews, documents };
}

export type TechnicalDomainRow = {
  id: string;
  code: string;
  label: string;
  position: number;
};

export async function getTechnicalDomains(actor: Actor): Promise<TechnicalDomainRow[]> {
  return db
    .select({
      id: technicalDomains.id,
      code: technicalDomains.code,
      label: technicalDomains.label,
      position: technicalDomains.position,
    })
    .from(technicalDomains)
    .where(
      and(
        eq(technicalDomains.organizationId, actor.organizationId),
        eq(technicalDomains.isActive, true),
      ),
    )
    .orderBy(technicalDomains.position, technicalDomains.label);
}

export type EquipmentCategoryRow = {
  id: string;
  code: string;
  name: string;
  family: string;
  description: string | null;
  equipmentCount: number;
};

export async function getEquipmentCategories(actor: Actor): Promise<EquipmentCategoryRow[]> {
  return db
    .select({
      id: equipmentCategories.id,
      code: equipmentCategories.code,
      name: equipmentCategories.name,
      family: equipmentCategories.family,
      description: equipmentCategories.description,
      equipmentCount: sql<number>`(select count(*)::int from equipment e where e.category_id = ${equipmentCategories.id} and e.archived_at is null)`,
    })
    .from(equipmentCategories)
    .where(eq(equipmentCategories.organizationId, actor.organizationId))
    .orderBy(equipmentCategories.family, equipmentCategories.name);
}

export type MissingProcedure = {
  equipmentId: string;
  internalRef: string;
  categoryName: string;
  reason: string;
};

export type ChecklistGenerationResult =
  | {
      ok: true;
      created: number;
      skipped: number;
      missing: MissingProcedure[];
      generated: Array<{ equipmentRef: string; versionLabel: string }>;
    }
  | { ok: false; error: string };

export type WorkOrderChecklistCoverage = {
  equipmentId: string;
  internalRef: string;
  categoryName: string;
  hasChecklist: boolean;
  requestId: string | null;
  requestStatus: string | null;
  requestMessage: string | null;
};

export async function getWorkOrderChecklistCoverage(
  actor: Actor,
  workOrderId: string,
): Promise<WorkOrderChecklistCoverage[]> {
  const workOrderRows = await db
    .select({ siteId: workOrders.siteId })
    .from(workOrders)
    .where(and(eq(workOrders.id, workOrderId), eq(workOrders.organizationId, actor.organizationId)))
    .limit(1);
  if (!workOrderRows[0]) return [];

  const scope = await getVisibleSiteIds(actor);
  if (!scope.all && !scope.ids.includes(workOrderRows[0].siteId)) return [];

  const rows = await db
    .select({
      equipmentId: equipment.id,
      internalRef: equipment.internalRef,
      categoryName: equipmentCategories.name,
      checklistId: checklists.id,
      requestId: procedureRequests.id,
      requestStatus: procedureRequests.status,
      requestMessage: procedureRequests.message,
    })
    .from(workOrderEquipment)
    .innerJoin(equipment, eq(workOrderEquipment.equipmentId, equipment.id))
    .innerJoin(equipmentCategories, eq(equipment.categoryId, equipmentCategories.id))
    .leftJoin(
      checklists,
      and(
        eq(checklists.workOrderId, workOrderId),
        eq(checklists.equipmentId, equipment.id),
      ),
    )
    .leftJoin(
      procedureRequests,
      and(
        eq(procedureRequests.workOrderId, workOrderId),
        eq(procedureRequests.equipmentId, equipment.id),
      ),
    )
    .where(eq(workOrderEquipment.workOrderId, workOrderId))
    .orderBy(equipment.internalRef);

  return rows.map((row) => ({
    equipmentId: row.equipmentId,
    internalRef: row.internalRef,
    categoryName: row.categoryName,
    hasChecklist: Boolean(row.checklistId),
    requestId: row.requestId,
    requestStatus: row.requestStatus,
    requestMessage: row.requestMessage,
  }));
}

type PublishedVersion = {
  id: string;
  versionNumber: number;
  procedureReference: string;
  procedureTitle: string;
  equipmentCategoryId: string | null;
  publishedAt: Date | null;
};

export async function generateChecklistsForWorkOrder(
  actor: Actor,
  workOrderId: string,
): Promise<ChecklistGenerationResult> {
  if (
    !can(actor, PERMISSIONS.WORK_ORDER_MANAGE) &&
    !can(actor, PERMISSIONS.PROCEDURE_MANAGE) &&
    !can(actor, PERMISSIONS.WORK_ORDER_EXECUTE)
  ) {
    return { ok: false, error: "Vous n'êtes pas autorisé à générer des checklists." };
  }

  const workOrderRows = await db
    .select({
      id: workOrders.id,
      reference: workOrders.reference,
      siteId: workOrders.siteId,
      type: workOrders.type,
      procedureVersionId: workOrders.procedureVersionId,
    })
    .from(workOrders)
    .where(and(eq(workOrders.id, workOrderId), eq(workOrders.organizationId, actor.organizationId)))
    .limit(1);

  const workOrder = workOrderRows[0];
  if (!workOrder) return { ok: false, error: "Intervention introuvable." };

  const scope = await getVisibleSiteIds(actor);
  if (!scope.all && !scope.ids.includes(workOrder.siteId)) {
    return { ok: false, error: "Intervention hors périmètre." };
  }

  const equipmentRows = await db
    .select({
      id: equipment.id,
      internalRef: equipment.internalRef,
      categoryId: equipment.categoryId,
      categoryName: equipmentCategories.name,
      status: equipment.status,
    })
    .from(workOrderEquipment)
    .innerJoin(equipment, eq(workOrderEquipment.equipmentId, equipment.id))
    .innerJoin(equipmentCategories, eq(equipment.categoryId, equipmentCategories.id))
    .where(eq(workOrderEquipment.workOrderId, workOrderId))
    .orderBy(equipment.internalRef);

  if (equipmentRows.length === 0) {
    return {
      ok: false,
      error: "Aucun équipement n'est associé à cette intervention. Ajoutez au moins un équipement.",
    };
  }

  const publishedRows = await db
    .select({
      id: procedureVersions.id,
      versionNumber: procedureVersions.versionNumber,
      procedureReference: procedures.reference,
      procedureTitle: procedures.title,
      equipmentCategoryId: procedures.equipmentCategoryId,
      publishedAt: procedureVersions.publishedAt,
    })
    .from(procedureVersions)
    .innerJoin(procedures, eq(procedureVersions.procedureId, procedures.id))
    .where(
      and(
        eq(procedures.organizationId, actor.organizationId),
        eq(procedures.interventionType, workOrder.type),
        eq(procedureVersions.status, "published"),
      ),
    );

  const latestByCategory = new Map<string, PublishedVersion>();
  for (const row of publishedRows as PublishedVersion[]) {
    if (!row.equipmentCategoryId) continue;
    const current = latestByCategory.get(row.equipmentCategoryId);
    if (
      !current ||
      (row.publishedAt?.getTime() ?? 0) > (current.publishedAt?.getTime() ?? 0) ||
      ((row.publishedAt?.getTime() ?? 0) === (current.publishedAt?.getTime() ?? 0) &&
        row.versionNumber > current.versionNumber)
    ) {
      latestByCategory.set(row.equipmentCategoryId, row);
    }
  }

  let explicitVersion: PublishedVersion | undefined;
  if (workOrder.procedureVersionId) {
    const rows = await db
      .select({
        id: procedureVersions.id,
        versionNumber: procedureVersions.versionNumber,
        procedureReference: procedures.reference,
        procedureTitle: procedures.title,
        equipmentCategoryId: procedures.equipmentCategoryId,
        publishedAt: procedureVersions.publishedAt,
        status: procedureVersions.status,
      })
      .from(procedureVersions)
      .innerJoin(procedures, eq(procedureVersions.procedureId, procedures.id))
      .where(
        and(
          eq(procedureVersions.id, workOrder.procedureVersionId),
          eq(procedures.organizationId, actor.organizationId),
        ),
      )
      .limit(1);
    if (rows[0]?.status === "published") explicitVersion = rows[0];
  }

  const missing: MissingProcedure[] = [];
  const selected: Array<{
    equipment: (typeof equipmentRows)[number];
    version: PublishedVersion;
  }> = [];

  for (const equipmentRow of equipmentRows) {
    const explicitMatches =
      explicitVersion &&
      (explicitVersion.equipmentCategoryId === null ||
        explicitVersion.equipmentCategoryId === equipmentRow.categoryId);

    const version = explicitMatches
      ? explicitVersion
      : latestByCategory.get(equipmentRow.categoryId);

    if (!version) {
      missing.push({
        equipmentId: equipmentRow.id,
        internalRef: equipmentRow.internalRef,
        categoryName: equipmentRow.categoryName,
        reason: "Aucune procédure publiée pour cette famille et ce type d'intervention.",
      });
      continue;
    }

    selected.push({ equipment: equipmentRow, version });
  }

  const versionIds = [...new Set(selected.map((item) => item.version.id))];
  const stepRows = versionIds.length
    ? await db
        .select({
          id: procedureSteps.id,
          procedureVersionId: procedureSteps.procedureVersionId,
          position: procedureSteps.position,
          title: procedureSteps.title,
          description: procedureSteps.description,
          criteria: procedureSteps.criteria,
          controlType: procedureSteps.controlType,
          isMandatory: procedureSteps.isMandatory,
          requiresMeasurement: procedureSteps.requiresMeasurement,
          measurementUnit: procedureSteps.measurementUnit,
          requiresPhoto: procedureSteps.requiresPhoto,
          requiresSignature: procedureSteps.requiresSignature,
          conditionRule: procedureSteps.conditionRule,
          conditionLabel: procedureSteps.conditionLabel,
          commentTemplates: procedureSteps.commentTemplates,
          phaseId: procedureSteps.phaseId,
          stepKind: procedureSteps.stepKind,
          isHoldPoint: procedureSteps.isHoldPoint,
          measurementThresholdId: procedureSteps.measurementThresholdId,
        })
        .from(procedureSteps)
        .where(inArray(procedureSteps.procedureVersionId, versionIds))
        .orderBy(procedureSteps.procedureVersionId, procedureSteps.position)
    : [];

  const phaseRows = versionIds.length
    ? await db
        .select({
          id: procedurePhases.id,
          procedureVersionId: procedurePhases.procedureVersionId,
          phase: procedurePhases.phase,
          position: procedurePhases.position,
          title: procedurePhases.title,
        })
        .from(procedurePhases)
        .where(inArray(procedurePhases.procedureVersionId, versionIds))
        .orderBy(procedurePhases.procedureVersionId, procedurePhases.position)
    : [];

  const phaseById = new Map(phaseRows.map((phase) => [phase.id, phase]));

  const stepsByVersion = new Map<string, typeof stepRows>();
  for (const step of stepRows) {
    const list = stepsByVersion.get(step.procedureVersionId) ?? [];
    list.push(step);
    stepsByVersion.set(step.procedureVersionId, list);
  }

  const existingRows = await db
    .select({
      procedureVersionId: checklists.procedureVersionId,
      equipmentId: checklists.equipmentId,
    })
    .from(checklists)
    .where(eq(checklists.workOrderId, workOrderId));

  const existingKeys = new Set(
    existingRows.map((row) => `${row.procedureVersionId}:${row.equipmentId ?? "none"}`),
  );

  let created = 0;
  let skipped = 0;
  const generated: Array<{ equipmentRef: string; versionLabel: string }> = [];

  await db.transaction(async (tx) => {
    for (const target of selected) {
      const key = `${target.version.id}:${target.equipment.id}`;
      if (existingKeys.has(key)) {
        skipped += 1;
        continue;
      }

      const steps = stepsByVersion.get(target.version.id) ?? [];
      if (steps.length === 0) {
        missing.push({
          equipmentId: target.equipment.id,
          internalRef: target.equipment.internalRef,
          categoryName: target.equipment.categoryName,
          reason: "La procédure publiée ne contient aucune étape.",
        });
        continue;
      }

      const [checklist] = await tx
        .insert(checklists)
        .values({
          workOrderId,
          equipmentId: target.equipment.id,
          procedureVersionId: target.version.id,
          status: "draft",
        })
        .returning({ id: checklists.id });

      const insertedItems = await tx
        .insert(checklistItems)
        .values(
          steps.map((step) => {
            const rule = parseConditionRule(step.conditionRule);
            const evaluation = evaluateCondition(rule, {
              equipmentStatus: target.equipment.status,
              previousResult: undefined,
            });
            const templates = buildCommentTemplates(
              step.title,
              target.equipment.internalRef,
              step.commentTemplates,
            );
            const phase = step.phaseId ? phaseById.get(step.phaseId) : undefined;

            return {
              checklistId: checklist.id,
              procedureStepId: step.id,
              position: step.position,
              label: step.title,
              isMandatory: step.isMandatory,
              requiresMeasurement: step.requiresMeasurement,
              measurementUnit: step.measurementUnit,
              requiresPhoto: step.requiresPhoto,
              requiresSignature: step.requiresSignature,
              conditionRule: rule as unknown as Record<string, unknown>,
              conditionLabel: step.conditionLabel ?? conditionLabel(rule),
              applicabilityStatus: evaluation.applicability,
              skipReason: evaluation.reason ?? null,
              commentTemplates: templates,
              phaseKey: phase?.phase ?? null,
              phasePosition: phase?.position ?? null,
              stepKind: step.stepKind,
              isHoldPoint: step.isHoldPoint,
              measurementThresholdId: step.measurementThresholdId,
              snapshot: {
                description: step.description,
                criteria: step.criteria,
                controlType: step.controlType,
                procedureReference: target.version.procedureReference,
                procedureTitle: target.version.procedureTitle,
                versionNumber: target.version.versionNumber,
                equipmentRef: target.equipment.internalRef,
                conditionRule: rule,
                commentTemplates: templates,
                phase: phase
                  ? { key: phase.phase, title: phase.title, position: phase.position }
                  : null,
                stepKind: step.stepKind,
                isHoldPoint: step.isHoldPoint,
                measurementThresholdId: step.measurementThresholdId,
                fictional: true,
              },
            };
          }),
        )
        .returning({
          id: checklistItems.id,
          position: checklistItems.position,
          label: checklistItems.label,
        });

      const holdPositions = new Set(
        steps
          .filter((step) => step.isHoldPoint || step.stepKind === "hold_point")
          .map((step) => step.position),
      );
      const holdItems = insertedItems.filter((item) => holdPositions.has(item.position));
      if (holdItems.length > 0) {
        await tx
          .insert(stopPoints)
          .values(
            holdItems.map((item) => ({
              workOrderId,
              checklistItemId: item.id,
              label: item.label,
              blocking: true,
              status: "pending" as const,
            })),
          )
          .onConflictDoNothing();
      }

      created += 1;
      generated.push({
        equipmentRef: target.equipment.internalRef,
        versionLabel: `${target.version.procedureReference} v${target.version.versionNumber}`,
      });
    }
  });

  return { ok: true, created, skipped, missing, generated };
}

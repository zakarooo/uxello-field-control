import { and, eq, inArray, isNull, ne, sql } from "drizzle-orm";
import { db } from "@/db";
import {
  anomalies,
  attachments,
  checklistItems,
  checklistResponseAttachments,
  checklistResponses,
  checklists,
  customers,
  equipment,
  measurements,
  procedurePhases,
  procedureRisks,
  procedureSafetyMeasures,
  procedureVersions,
  procedures,
  sites,
  stopPoints,
  signatures,
  users,
  workOrders,
} from "@/db/schema";
import type { Actor } from "@/server/auth/actor";
import { getWorkOrderScopeCondition } from "@/server/auth/scope";
import {
  buildCommentTemplates,
  evaluateCondition,
  parseConditionRule,
} from "@/lib/checklist-rules";
import { phaseGateBlockers, type PhaseGateItem } from "@/lib/procedure-phases";

export type ExecutionItem = {
  id: string;
  position: number;
  label: string;
  isMandatory: boolean;
  requiresMeasurement: boolean;
  measurementUnit: string | null;
  requiresPhoto: boolean;
  requiresSignature: boolean;
  conditionLabel: string | null;
  applicabilityStatus: string;
  skipReason: string | null;
  phaseKey: string | null;
  phasePosition: number | null;
  stepKind: string;
  isHoldPoint: boolean;
  commentTemplates: Record<string, string> | null;
  snapshot: Record<string, unknown>;
  signature: { signerName: string; signedAt: Date; comment: string | null } | null;
  response: {
    id: string;
    result: string | null;
    justification: string | null;
    comment: string | null;
    respondedAt: Date | null;
    responderName: string | null;
  } | null;
  measurements: Array<{
    id: string;
    value: string | null;
    unit: string;
    instrument: string | null;
    instrumentRef: string | null;
    result: string;
    measuredAt: Date;
    comment: string | null;
    attachmentId: string | null;
    attachmentName: string | null;
  }>;
  photos: Array<{
    id: string;
    attachmentId: string;
    fileName: string;
    mimeType: string;
  }>;
};

export type ExecutionModeOperatoire = {
  objective: string | null;
  scope: string | null;
  installationType: string | null;
  prerequisites: string | null;
  safetyConditions: string | null;
  returnToServiceConditions: string | null;
  anomalyManagement: string | null;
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
    position: number;
    hazard: string;
    severity: string;
    probability: string;
    prevention: string | null;
    residualRisk: string | null;
  }>;
  safetyMeasures: Array<{
    id: string;
    position: number;
    measureType: string;
    description: string;
    requiresAuthorization: boolean;
    verification: string | null;
    restoration: string | null;
  }>;
};

export type ExecutionChecklist = {
  id: string;
  equipmentId: string | null;
  equipmentRef: string | null;
  procedureReference: string;
  versionNumber: number;
  status: string;
  modeOperatoire: ExecutionModeOperatoire;
  items: ExecutionItem[];
  answered: number;
  total: number;
};

export type ExecutionWorkspace = {
  workOrder: {
    id: string;
    reference: string;
    title: string;
    status: string;
    siteId: string;
    siteName: string;
    customerName: string;
    responsibleName: string | null;
    scheduledDate: string | null;
    startedAt: Date | null;
    completedAt: Date | null;
    description: string | null;
  };
  checklists: ExecutionChecklist[];
  stopPoints: Array<{ id: string; label: string; status: string; blocking: boolean }>;
};

export async function getExecutionWorkspace(
  actor: Actor,
  workOrderId: string,
): Promise<ExecutionWorkspace | null> {
  const workOrderScope = await getWorkOrderScopeCondition(actor);
  const workOrderRows = await db
    .select({
      id: workOrders.id,
      reference: workOrders.reference,
      title: workOrders.title,
      status: workOrders.status,
      siteId: workOrders.siteId,
      siteName: sites.name,
      customerName: customers.name,
      responsibleName: users.name,
      scheduledDate: workOrders.scheduledDate,
      startedAt: workOrders.startedAt,
      completedAt: workOrders.completedAt,
      description: workOrders.description,
    })
    .from(workOrders)
    .innerJoin(sites, eq(workOrders.siteId, sites.id))
    .innerJoin(customers, eq(workOrders.customerId, customers.id))
    .leftJoin(users, eq(workOrders.responsibleId, users.id))
    .where(
      and(
        eq(workOrders.id, workOrderId),
        eq(workOrders.organizationId, actor.organizationId),
        workOrderScope,
      ),
    )
    .limit(1);

  const workOrder = workOrderRows[0];
  if (!workOrder) return null;

  const checklistRows = await db
    .select({
      id: checklists.id,
      procedureVersionId: checklists.procedureVersionId,
      equipmentId: checklists.equipmentId,
      equipmentRef: equipment.internalRef,
      procedureReference: procedures.reference,
      versionNumber: procedureVersions.versionNumber,
      status: checklists.status,
    })
    .from(checklists)
    .leftJoin(equipment, eq(checklists.equipmentId, equipment.id))
    .innerJoin(procedureVersions, eq(checklists.procedureVersionId, procedureVersions.id))
    .innerJoin(procedures, eq(procedureVersions.procedureId, procedures.id))
    .where(eq(checklists.workOrderId, workOrderId))
    .orderBy(checklists.generatedAt);

  const checklistIds = checklistRows.map((checklist) => checklist.id);
  const versionIds = [...new Set(checklistRows.map((checklist) => checklist.procedureVersionId))];

  const [modeRows, phaseRows, riskRows, safetyRows] = versionIds.length
    ? await Promise.all([
        db
          .select({
            id: procedureVersions.id,
            objective: procedureVersions.objective,
            scope: procedureVersions.scope,
            installationType: procedureVersions.installationType,
            prerequisites: procedureVersions.prerequisites,
            safetyConditions: procedureVersions.safetyConditions,
            returnToServiceConditions: procedureVersions.returnToServiceConditions,
            anomalyManagement: procedureVersions.anomalyManagement,
          })
          .from(procedureVersions)
          .where(inArray(procedureVersions.id, versionIds)),
        db
          .select({
            id: procedurePhases.id,
            procedureVersionId: procedurePhases.procedureVersionId,
            phase: procedurePhases.phase,
            position: procedurePhases.position,
            title: procedurePhases.title,
            description: procedurePhases.description,
            objective: procedurePhases.objective,
          })
          .from(procedurePhases)
          .where(inArray(procedurePhases.procedureVersionId, versionIds))
          .orderBy(procedurePhases.position),
        db
          .select({
            id: procedureRisks.id,
            procedureVersionId: procedureRisks.procedureVersionId,
            position: procedureRisks.position,
            hazard: procedureRisks.hazard,
            severity: procedureRisks.severity,
            probability: procedureRisks.probability,
            prevention: procedureRisks.prevention,
            residualRisk: procedureRisks.residualRisk,
          })
          .from(procedureRisks)
          .where(inArray(procedureRisks.procedureVersionId, versionIds))
          .orderBy(procedureRisks.position),
        db
          .select({
            id: procedureSafetyMeasures.id,
            procedureVersionId: procedureSafetyMeasures.procedureVersionId,
            position: procedureSafetyMeasures.position,
            measureType: procedureSafetyMeasures.measureType,
            description: procedureSafetyMeasures.description,
            requiresAuthorization: procedureSafetyMeasures.requiresAuthorization,
            verification: procedureSafetyMeasures.verification,
            restoration: procedureSafetyMeasures.restoration,
          })
          .from(procedureSafetyMeasures)
          .where(inArray(procedureSafetyMeasures.procedureVersionId, versionIds))
          .orderBy(procedureSafetyMeasures.position),
      ])
    : [[], [], [], []];

  const modeByVersion = new Map(modeRows.map((row) => [row.id, row]));
  const itemRows = checklistIds.length
    ? await db
        .select({
          id: checklistItems.id,
          checklistId: checklistItems.checklistId,
          position: checklistItems.position,
          label: checklistItems.label,
          isMandatory: checklistItems.isMandatory,
          requiresMeasurement: checklistItems.requiresMeasurement,
          measurementUnit: checklistItems.measurementUnit,
          requiresPhoto: checklistItems.requiresPhoto,
          requiresSignature: checklistItems.requiresSignature,
          conditionLabel: checklistItems.conditionLabel,
          applicabilityStatus: checklistItems.applicabilityStatus,
          skipReason: checklistItems.skipReason,
          phaseKey: checklistItems.phaseKey,
          phasePosition: checklistItems.phasePosition,
          stepKind: checklistItems.stepKind,
          isHoldPoint: checklistItems.isHoldPoint,
          commentTemplates: checklistItems.commentTemplates,
          snapshot: checklistItems.snapshot,
          responseId: checklistResponses.id,
          result: checklistResponses.result,
          justification: checklistResponses.justification,
          comment: checklistResponses.comment,
          respondedAt: checklistResponses.respondedAt,
          responderName: users.name,
        })
        .from(checklistItems)
        .leftJoin(checklistResponses, eq(checklistResponses.checklistItemId, checklistItems.id))
        .leftJoin(users, eq(checklistResponses.respondedBy, users.id))
        .where(inArray(checklistItems.checklistId, checklistIds))
        .orderBy(checklistItems.checklistId, checklistItems.position)
    : [];

  const responseIds = itemRows
    .map((item) => item.responseId)
    .filter((id): id is string => Boolean(id));
  const itemIds = itemRows.map((item) => item.id);

  const [measurementRows, photoRows, stopPointRows, signatureRows] = await Promise.all([
    db
      .select({
        id: measurements.id,
        checklistResponseId: measurements.checklistResponseId,
        value: measurements.value,
        unit: measurements.unit,
        instrument: measurements.instrument,
        instrumentRef: measurements.instrumentRef,
        result: measurements.result,
        measuredAt: measurements.measuredAt,
        comment: measurements.comment,
        attachmentId: attachments.id,
        attachmentName: attachments.fileName,
      })
      .from(measurements)
      .leftJoin(attachments, eq(measurements.attachmentId, attachments.id))
      .where(eq(measurements.workOrderId, workOrderId)),
    responseIds.length
      ? db
          .select({
            id: checklistResponseAttachments.id,
            checklistResponseId: checklistResponseAttachments.checklistResponseId,
            attachmentId: attachments.id,
            fileName: attachments.fileName,
            mimeType: attachments.mimeType,
          })
          .from(checklistResponseAttachments)
          .innerJoin(attachments, eq(checklistResponseAttachments.attachmentId, attachments.id))
          .where(inArray(checklistResponseAttachments.checklistResponseId, responseIds))
      : [],
    db
      .select({
        id: stopPoints.id,
        label: stopPoints.label,
        status: stopPoints.status,
        blocking: stopPoints.blocking,
      })
      .from(stopPoints)
      .where(eq(stopPoints.workOrderId, workOrderId)),
    db
      .select({
        documentId: signatures.documentId,
        signerName: signatures.signerName,
        signedAt: signatures.signedAt,
        comment: signatures.comment,
      })
      .from(signatures)
      .where(
        and(
          eq(signatures.documentType, "checklist_item"),
          inArray(signatures.documentId, itemIds),
        ),
      ),
  ]);

  const itemsByChecklist = new Map<string, ExecutionItem[]>();
  const equipmentRefByChecklist = new Map(
    checklistRows.map((checklist) => [checklist.id, checklist.equipmentRef ?? "équipement"]),
  );
  for (const item of itemRows) {
    const measurementsForItem = measurementRows.filter(
      (measurement) => measurement.checklistResponseId === item.responseId,
    );
    const photosForItem = photoRows.filter(
      (photo) => photo.checklistResponseId === item.responseId,
    );
    const signature = signatureRows.find((row) => row.documentId === item.id);
    const mapped: ExecutionItem = {
      id: item.id,
      position: item.position,
      label: item.label,
      isMandatory: item.isMandatory,
      requiresMeasurement: item.requiresMeasurement,
      measurementUnit: item.measurementUnit,
      requiresPhoto: item.requiresPhoto,
      requiresSignature: item.requiresSignature,
      conditionLabel: item.conditionLabel,
      applicabilityStatus: item.applicabilityStatus,
      skipReason: item.skipReason,
      phaseKey: item.phaseKey,
      phasePosition: item.phasePosition,
      stepKind: item.stepKind,
      isHoldPoint: item.isHoldPoint,
      commentTemplates:
        item.commentTemplates ??
        buildCommentTemplates(
          item.label,
          equipmentRefByChecklist.get(item.checklistId) ?? "équipement",
        ),
      snapshot: item.snapshot,
      response: item.responseId
        ? {
            id: item.responseId,
            result: item.result,
            justification: item.justification,
            comment: item.comment,
            respondedAt: item.respondedAt,
            responderName: item.responderName,
          }
        : null,
      measurements: measurementsForItem.map((measurement) => ({
        id: measurement.id,
        value: measurement.value,
        unit: measurement.unit,
        instrument: measurement.instrument,
        instrumentRef: measurement.instrumentRef,
        result: measurement.result,
        measuredAt: measurement.measuredAt,
        comment: measurement.comment,
        attachmentId: measurement.attachmentId,
        attachmentName: measurement.attachmentName,
      })),
      photos: photosForItem.map((photo) => ({
        id: photo.id,
        attachmentId: photo.attachmentId,
        fileName: photo.fileName,
        mimeType: photo.mimeType,
      })),
      signature: signature
        ? {
            signerName: signature.signerName,
            signedAt: signature.signedAt,
            comment: signature.comment,
          }
        : null,
    };
    const list = itemsByChecklist.get(item.checklistId) ?? [];
    list.push(mapped);
    itemsByChecklist.set(item.checklistId, list);
  }

  const checklistsWithItems: ExecutionChecklist[] = checklistRows.map((checklist) => {
    const { procedureVersionId, ...checklistData } = checklist;
    const items = itemsByChecklist.get(checklist.id) ?? [];
    const mode = modeByVersion.get(procedureVersionId);
    return {
      ...checklistData,
      modeOperatoire: {
        objective: mode?.objective ?? null,
        scope: mode?.scope ?? null,
        installationType: mode?.installationType ?? null,
        prerequisites: mode?.prerequisites ?? null,
        safetyConditions: mode?.safetyConditions ?? null,
        returnToServiceConditions: mode?.returnToServiceConditions ?? null,
        anomalyManagement: mode?.anomalyManagement ?? null,
        phases: phaseRows
          .filter((phase) => phase.procedureVersionId === procedureVersionId)
          .map((phase) => ({
            id: phase.id,
            phase: phase.phase,
            position: phase.position,
            title: phase.title,
            description: phase.description,
            objective: phase.objective,
          })),
        risks: riskRows
          .filter((risk) => risk.procedureVersionId === procedureVersionId)
          .map((risk) => ({
            id: risk.id,
            position: risk.position,
            hazard: risk.hazard,
            severity: risk.severity,
            probability: risk.probability,
            prevention: risk.prevention,
            residualRisk: risk.residualRisk,
          })),
        safetyMeasures: safetyRows
          .filter((measure) => measure.procedureVersionId === procedureVersionId)
          .map((measure) => ({
            id: measure.id,
            position: measure.position,
            measureType: measure.measureType,
            description: measure.description,
            requiresAuthorization: measure.requiresAuthorization,
            verification: measure.verification,
            restoration: measure.restoration,
          })),
      },
      items,
      total: items.length,
      answered: items.filter((item) => item.response?.result).length,
    };
  });

  return {
    workOrder,
    checklists: checklistsWithItems,
    stopPoints: stopPointRows,
  };
}

/**
 * Vérifie les phases amont d'une checklist avant d'accepter un contrôle.
 * Les éléments obligatoires de préparation/sécurité doivent avoir une réponse
 * avant de saisir une phase aval. Les checklists historiques sans phase
 * (phaseKey null) restent compatibles et ne sont jamais bloquées.
 */
export async function getChecklistPhaseGateBlockers(
  checklistId: string,
  targetPhaseKey: string | null,
): Promise<PhaseGateItem[]> {
  if (!targetPhaseKey) return [];

  const rows = await db
    .select({
      label: checklistItems.label,
      phaseKey: checklistItems.phaseKey,
      isMandatory: checklistItems.isMandatory,
      applicabilityStatus: checklistItems.applicabilityStatus,
      result: checklistResponses.result,
    })
    .from(checklistItems)
    .leftJoin(
      checklistResponses,
      eq(checklistResponses.checklistItemId, checklistItems.id),
    )
    .where(eq(checklistItems.checklistId, checklistId));

  return phaseGateBlockers(
    rows.map((row) => ({
      label: row.label,
      phaseKey: row.phaseKey,
      isMandatory: row.isMandatory,
      applicabilityStatus: row.applicabilityStatus,
      hasResponse: Boolean(row.result),
    })),
    targetPhaseKey,
  );
}

/**
 * Recalcule l'applicabilité des contrôles conditionnels d'une checklist.
 * L'état de l'équipement et les résultats précédents servent de contexte.
 * Un contrôle ignoré conserve la règle et la raison dans la checklist.
 */
export async function recalculateChecklistApplicability(checklistId: string): Promise<void> {
  const checklistRows = await db
    .select({ equipmentStatus: equipment.status })
    .from(checklists)
    .leftJoin(equipment, eq(checklists.equipmentId, equipment.id))
    .where(eq(checklists.id, checklistId))
    .limit(1);

  if (!checklistRows[0]) return;

  const itemRows = await db
    .select({
      id: checklistItems.id,
      position: checklistItems.position,
      conditionRule: checklistItems.conditionRule,
      applicabilityStatus: checklistItems.applicabilityStatus,
      skipReason: checklistItems.skipReason,
    })
    .from(checklistItems)
    .where(eq(checklistItems.checklistId, checklistId))
    .orderBy(checklistItems.position);

  const responseRows = await db
    .select({
      position: checklistItems.position,
      result: checklistResponses.result,
    })
    .from(checklistResponses)
    .innerJoin(checklistItems, eq(checklistResponses.checklistItemId, checklistItems.id))
    .where(eq(checklistItems.checklistId, checklistId));

  const resultsByPosition = new Map(
    responseRows.map((response) => [response.position, response.result]),
  );

  for (const item of itemRows) {
    const rule = parseConditionRule(item.conditionRule);
    const evaluation = evaluateCondition(rule, {
      equipmentStatus: checklistRows[0].equipmentStatus ?? null,
      previousResult:
        rule.type === "previous_result"
          ? resultsByPosition.get(rule.stepPosition)
          : undefined,
    });

    if (
      item.applicabilityStatus !== evaluation.applicability ||
      (item.skipReason ?? null) !== (evaluation.reason ?? null)
    ) {
      await db
        .update(checklistItems)
        .set({
          applicabilityStatus: evaluation.applicability,
          skipReason: evaluation.reason ?? null,
        })
        .where(eq(checklistItems.id, item.id));
    }
  }
}

/* -------------------------------------------------------------------------- */
/* Contrôles de clôture                                                       */
/* -------------------------------------------------------------------------- */

export type ClosureBlockers = {
  blockingStopPoints: number;
  missingResults: number;
  missingMeasurements: number;
  missingPhotos: number;
  missingSignatures: number;
  nonConformingWithoutAnomaly: number;
  openCriticalAnomalies: number;
};

export function closureBlockerMessages(blockers: ClosureBlockers): string[] {
  return [
    blockers.blockingStopPoints > 0
      ? `Un point d'arrêt bloquant n'est pas levé.`
      : null,
    blockers.missingResults > 0
      ? `${blockers.missingResults} contrôle(s) obligatoire(s) non renseigné(s)`
      : null,
    blockers.missingMeasurements > 0
      ? `${blockers.missingMeasurements} mesure(s) obligatoire(s) manquante(s)`
      : null,
    blockers.missingPhotos > 0
      ? `${blockers.missingPhotos} photo(s) obligatoire(s) manquante(s)`
      : null,
    blockers.missingSignatures > 0
      ? `${blockers.missingSignatures} signature(s) requise(s) manquante(s)`
      : null,
    blockers.nonConformingWithoutAnomaly > 0
      ? `${blockers.nonConformingWithoutAnomaly} contrôle(s) non conforme(s) sans anomalie liée`
      : null,
    blockers.openCriticalAnomalies > 0
      ? "Une anomalie critique de cette intervention doit être validée ou clôturée avant la terminaison."
      : null,
  ].filter((message): message is string => Boolean(message));
}

/**
 * Garde-fous de sécurité à revérifier au moment de la clôture.
 * Les contrôles de complétude ont déjà été validés lors de l'envoi en validation.
 */
export function closureSafetyMessages(blockers: ClosureBlockers): string[] {
  return [
    blockers.blockingStopPoints > 0
      ? `Un point d'arrêt bloquant n'est pas levé.`
      : null,
    blockers.nonConformingWithoutAnomaly > 0
      ? `${blockers.nonConformingWithoutAnomaly} contrôle(s) non conforme(s) sans anomalie liée`
      : null,
    blockers.openCriticalAnomalies > 0
      ? "Une anomalie critique de cette intervention doit être validée ou clôturée avant la clôture."
      : null,
  ].filter((message): message is string => Boolean(message));
}

export async function getWorkOrderClosureBlockers(
  organizationId: string,
  workOrderId: string,
): Promise<ClosureBlockers> {
  const blocking = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(stopPoints)
    .where(
      and(
        eq(stopPoints.workOrderId, workOrderId),
        eq(stopPoints.blocking, true),
        sql`${stopPoints.status} <> 'released'`,
      ),
    );

  const coverage = await db
    .select({
      id: checklistItems.id,
      isMandatory: checklistItems.isMandatory,
      requiresMeasurement: checklistItems.requiresMeasurement,
      requiresPhoto: checklistItems.requiresPhoto,
      requiresSignature: checklistItems.requiresSignature,
      responseId: checklistResponses.id,
      responseResult: checklistResponses.result,
    })
    .from(checklistItems)
    .innerJoin(checklists, eq(checklistItems.checklistId, checklists.id))
    .leftJoin(checklistResponses, eq(checklistResponses.checklistItemId, checklistItems.id))
    .where(
      and(
        eq(checklists.workOrderId, workOrderId),
        ne(checklistItems.applicabilityStatus, "skipped"),
      ),
    );

  const responseIds = coverage
    .map((item) => item.responseId)
    .filter((id): id is string => Boolean(id));

  const [measurementRows, photoRows, signatureRows] = await Promise.all([
    responseIds.length
      ? db
          .select({ checklistResponseId: measurements.checklistResponseId })
          .from(measurements)
          .where(
            and(
              eq(measurements.workOrderId, workOrderId),
              inArray(measurements.checklistResponseId, responseIds),
            ),
          )
      : [],
    responseIds.length
      ? db
          .select({ checklistResponseId: checklistResponseAttachments.checklistResponseId })
          .from(checklistResponseAttachments)
          .innerJoin(attachments, eq(checklistResponseAttachments.attachmentId, attachments.id))
          .where(
            and(
              inArray(checklistResponseAttachments.checklistResponseId, responseIds),
              sql`${attachments.mimeType} LIKE 'image/%'`,
            ),
          )
      : [],
    db
      .select({ documentId: signatures.documentId })
      .from(signatures)
      .where(
        and(
          eq(signatures.documentType, "checklist_item"),
          inArray(
            signatures.documentId,
            coverage.map((item) => item.id),
          ),
        ),
      ),
  ]);

  const measured = new Set(measurementRows.map((row) => row.checklistResponseId));
  const photographed = new Set(photoRows.map((row) => row.checklistResponseId));
  const signed = new Set(signatureRows.map((row) => row.documentId));

  const criticalAnomalies = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(anomalies)
    .where(
      and(
        eq(anomalies.organizationId, organizationId),
        eq(anomalies.workOrderId, workOrderId),
        eq(anomalies.severity, "critical"),
        sql`${anomalies.status} NOT IN ('validated', 'closed')`,
      ),
    );

  const nonConformingRows = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(checklistResponses)
    .innerJoin(checklistItems, eq(checklistResponses.checklistItemId, checklistItems.id))
    .innerJoin(checklists, eq(checklistItems.checklistId, checklists.id))
    .leftJoin(anomalies, eq(anomalies.checklistResponseId, checklistResponses.id))
    .where(
      and(
        eq(checklists.workOrderId, workOrderId),
        eq(checklistResponses.result, "non_conforme"),
        isNull(anomalies.id),
      ),
    );

  return {
    blockingStopPoints: blocking[0]?.count ?? 0,
    missingResults: coverage.filter(
      (item) => item.isMandatory && item.responseResult === null,
    ).length,
    missingMeasurements: coverage.filter(
      (item) =>
        item.responseResult !== null &&
        item.requiresMeasurement &&
        item.responseId &&
        !measured.has(item.responseId),
    ).length,
    missingPhotos: coverage.filter(
      (item) =>
        item.responseResult !== null &&
        item.requiresPhoto &&
        item.responseId &&
        !photographed.has(item.responseId),
    ).length,
    missingSignatures: coverage.filter(
      (item) =>
        item.responseResult !== null &&
        item.requiresSignature &&
        !signed.has(item.id),
    ).length,
    nonConformingWithoutAnomaly: nonConformingRows[0]?.count ?? 0,
    openCriticalAnomalies: criticalAnomalies[0]?.count ?? 0,
  };
}

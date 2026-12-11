import { and, desc, eq, inArray, sql } from "drizzle-orm";
import { db } from "@/db";
import {
  anomalies,
  attachments,
  businessUnits,
  checklistItems,
  checklistResponseAttachments,
  checklistResponses,
  checklists,
  correctiveActions,
  customers,
  equipment,
  equipmentCategories,
  measurements,
  procedureVersions,
  procedures,
  reportVersions,
  reports,
  signatures,
  sites,
  users,
  validations,
  workOrderAssignments,
  workOrders,
} from "@/db/schema";
import type { Actor } from "@/server/auth/actor";
import { can } from "@/server/auth/actor";
import { getVisibleSiteIds, getWorkOrderScopeCondition } from "@/server/auth/scope";
import { writeAuditTx } from "@/server/audit";
import { PERMISSIONS } from "@/lib/permissions";
import {
  conformityRate,
  summarizeChecklistResults,
  type ChecklistResultCounts,
} from "@/lib/validation-workflow";
import { buildReportPdf } from "@/lib/report-pdf";
import { deleteDocument, storeBuffer } from "@/server/storage/local";

export type ReportChecklistItem = {
  position: number;
  label: string;
  result: string | null;
  justification: string | null;
  comment: string | null;
  measurements: Array<{
    value: string | null;
    unit: string;
    result: string;
    instrument: string | null;
  }>;
  photos: string[];
};

export type ReportSnapshot = {
  reportNumber: string;
  generatedAt: string;
  generatedByName: string;
  workOrder: {
    id: string;
    reference: string;
    title: string;
    type: string;
    status: string;
    priority: string;
    scheduledDate: string | null;
    completedAt: string | null;
    customerName: string;
    siteName: string;
    businessUnitName: string | null;
    responsibleName: string | null;
    technicians: string[];
  };
  checklists: Array<{
    equipmentRef: string;
    categoryName: string;
    procedureReference: string;
    versionNumber: number;
    status: string;
    items: ReportChecklistItem[];
  }>;
  summary: ChecklistResultCounts & { conformityRate: number };
  anomalies: Array<{
    reference: string;
    title: string;
    description: string | null;
    severity: string;
    priority: string;
    status: string;
    dueDate: string | null;
  }>;
  correctiveActions: Array<{
    anomalyReference: string;
    description: string;
    status: string;
    ownerName: string | null;
    dueDate: string | null;
    completedAt: string | null;
  }>;
  validations: Array<{
    cycle: number;
    level: string;
    label: string | null;
    decision: string;
    validatorName: string | null;
    decidedAt: string | null;
    comment: string | null;
    signature: {
      signerName: string;
      signerRole: string;
      signedAt: string;
      evidenceHash: string;
    } | null;
  }>;
  conclusion: string;
};

export type ReportVersionRow = {
  id: string;
  versionNumber: number;
  sha256: string;
  generatedAt: Date;
  isArchived: boolean;
  generatedByName: string | null;
};

export type ReportListItem = {
  id: string;
  reportNumber: string;
  status: string;
  currentVersion: number;
  workOrderId: string;
  workOrderReference: string;
  workOrderTitle: string;
  customerName: string;
  siteName: string;
  archivedAt: Date | null;
  versions: ReportVersionRow[];
};

function iso(value: Date | string | null | undefined): string | null {
  if (!value) return null;
  return typeof value === "string" ? value : value.toISOString();
}

function buildConclusion(summary: ChecklistResultCounts): string {
  if (summary.total === 0) {
    return "Aucun contrôle n'a été enregistré pour cette intervention. Ce rapport ne peut pas conclure à la conformité.";
  }
  if (summary.nonConforme > 0) {
    return `Le rapport recense ${summary.nonConforme} contrôle(s) non conforme(s). Les anomalies et actions associées doivent être traitées selon les règles de sécurité applicables.`;
  }
  if (summary.nonTeste > 0 || summary.pending > 0) {
    return `Le rapport recense ${summary.nonTeste} contrôle(s) non testé(s) et ${summary.pending} contrôle(s) non renseigné(s). Ces résultats ne valent pas conformité.`;
  }
  return "Tous les contrôles enregistrés sont conformes ou non applicables avec justification. La conformité globale reste à confirmer par les règles métier et de sécurité du site.";
}

export async function buildWorkOrderReportSnapshot(
  actor: Actor,
  workOrderId: string,
): Promise<ReportSnapshot | null> {
  const workOrderScope = await getWorkOrderScopeCondition(actor);
  const workOrderRows = await db
    .select({
      id: workOrders.id,
      reference: workOrders.reference,
      title: workOrders.title,
      type: workOrders.type,
      status: workOrders.status,
      priority: workOrders.priority,
      scheduledDate: workOrders.scheduledDate,
      completedAt: workOrders.completedAt,
      customerName: customers.name,
      siteName: sites.name,
      businessUnitName: businessUnits.name,
      responsibleName: users.name,
    })
    .from(workOrders)
    .innerJoin(customers, eq(workOrders.customerId, customers.id))
    .innerJoin(sites, eq(workOrders.siteId, sites.id))
    .leftJoin(businessUnits, eq(workOrders.businessUnitId, businessUnits.id))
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

  const [assignmentRows, checklistRows, anomalyRows, validationRows] = await Promise.all([
    db
      .select({ name: users.name, roleOnJob: workOrderAssignments.roleOnJob })
      .from(workOrderAssignments)
      .innerJoin(users, eq(workOrderAssignments.userId, users.id))
      .where(eq(workOrderAssignments.workOrderId, workOrderId))
      .orderBy(users.name),
    db
      .select({
        id: checklists.id,
        equipmentRef: equipment.internalRef,
        categoryName: equipmentCategories.name,
        procedureReference: procedures.reference,
        versionNumber: procedureVersions.versionNumber,
        status: checklists.status,
      })
      .from(checklists)
      .innerJoin(equipment, eq(checklists.equipmentId, equipment.id))
      .innerJoin(equipmentCategories, eq(equipment.categoryId, equipmentCategories.id))
      .innerJoin(procedureVersions, eq(checklists.procedureVersionId, procedureVersions.id))
      .innerJoin(procedures, eq(procedureVersions.procedureId, procedures.id))
      .where(eq(checklists.workOrderId, workOrderId))
      .orderBy(checklists.generatedAt),
    db
      .select({
        reference: anomalies.reference,
        title: anomalies.title,
        description: anomalies.description,
        severity: anomalies.severity,
        priority: anomalies.priority,
        status: anomalies.status,
        dueDate: anomalies.dueDate,
      })
      .from(anomalies)
      .where(eq(anomalies.workOrderId, workOrderId))
      .orderBy(anomalies.reference),
    db
      .select({
        cycle: validations.validationCycle,
        level: validations.level,
        label: validations.label,
        decision: validations.decision,
        validatorName: users.name,
        decidedAt: validations.decidedAt,
        comment: validations.comment,
        signerName: signatures.signerName,
        signerRole: signatures.signerRole,
        signedAt: signatures.signedAt,
        evidenceHash: signatures.evidenceHash,
      })
      .from(validations)
      .leftJoin(users, eq(validations.validatorId, users.id))
      .leftJoin(signatures, eq(signatures.validationId, validations.id))
      .where(eq(validations.workOrderId, workOrderId))
      .orderBy(validations.validationCycle, validations.position),
  ]);

  const checklistIds = checklistRows.map((row) => row.id);
  const itemRows = checklistIds.length
    ? await db
        .select({
          checklistId: checklistItems.checklistId,
          position: checklistItems.position,
          label: checklistItems.label,
          result: checklistResponses.result,
          justification: checklistResponses.justification,
          comment: checklistResponses.comment,
          responseId: checklistResponses.id,
        })
        .from(checklistItems)
        .leftJoin(checklistResponses, eq(checklistResponses.checklistItemId, checklistItems.id))
        .where(inArray(checklistItems.checklistId, checklistIds))
        .orderBy(checklistItems.checklistId, checklistItems.position)
    : [];

  const responseIds = itemRows
    .map((item) => item.responseId)
    .filter((id): id is string => Boolean(id));

  const [measurementRows, photoRows] = await Promise.all([
    db
      .select({
        checklistResponseId: measurements.checklistResponseId,
        value: measurements.value,
        unit: measurements.unit,
        result: measurements.result,
        instrument: measurements.instrument,
      })
      .from(measurements)
      .where(eq(measurements.workOrderId, workOrderId)),
    responseIds.length
      ? db
          .select({
            checklistResponseId: checklistResponseAttachments.checklistResponseId,
            fileName: attachments.fileName,
          })
          .from(checklistResponseAttachments)
          .innerJoin(attachments, eq(checklistResponseAttachments.attachmentId, attachments.id))
          .where(inArray(checklistResponseAttachments.checklistResponseId, responseIds))
      : [],
  ]);

  const correctiveRows = await db
    .select({
      anomalyReference: anomalies.reference,
      description: correctiveActions.description,
      status: correctiveActions.status,
      ownerName: users.name,
      dueDate: correctiveActions.dueDate,
      completedAt: correctiveActions.completedAt,
    })
    .from(correctiveActions)
    .innerJoin(anomalies, eq(correctiveActions.anomalyId, anomalies.id))
    .leftJoin(users, eq(correctiveActions.ownerId, users.id))
    .where(eq(anomalies.workOrderId, workOrderId))
    .orderBy(anomalies.reference, correctiveActions.createdAt);

  const results = itemRows.map((item) => item.result);
  const summary = summarizeChecklistResults(results);

  return {
    reportNumber: "BROUILLON",
    generatedAt: new Date().toISOString(),
    generatedByName: actor.name,
    workOrder: {
      id: workOrder.id,
      reference: workOrder.reference,
      title: workOrder.title,
      type: workOrder.type,
      status: workOrder.status,
      priority: workOrder.priority,
      scheduledDate: iso(workOrder.scheduledDate),
      completedAt: iso(workOrder.completedAt),
      customerName: workOrder.customerName,
      siteName: workOrder.siteName,
      businessUnitName: workOrder.businessUnitName,
      responsibleName: workOrder.responsibleName,
      technicians: assignmentRows.map((row) => `${row.name} (${row.roleOnJob})`),
    },
    checklists: checklistRows.map((checklist) => ({
      equipmentRef: checklist.equipmentRef,
      categoryName: checklist.categoryName,
      procedureReference: checklist.procedureReference,
      versionNumber: checklist.versionNumber,
      status: checklist.status,
      items: itemRows
        .filter((item) => item.checklistId === checklist.id)
        .map((item) => ({
          position: item.position,
          label: item.label,
          result: item.result,
          justification: item.justification,
          comment: item.comment,
          measurements: measurementRows
            .filter((measurement) => measurement.checklistResponseId === item.responseId)
            .map((measurement) => ({
              value: measurement.value,
              unit: measurement.unit,
              result: measurement.result,
              instrument: measurement.instrument,
            })),
          photos: photoRows
            .filter((photo) => photo.checklistResponseId === item.responseId)
            .map((photo) => photo.fileName),
        })),
    })),
    summary: { ...summary, conformityRate: conformityRate(summary) },
    anomalies: anomalyRows,
    correctiveActions: correctiveRows.map((row) => ({
      ...row,
      completedAt: iso(row.completedAt),
    })),
    validations: validationRows.map((row) => ({
      cycle: row.cycle,
      level: row.level,
      label: row.label,
      decision: row.decision,
      validatorName: row.validatorName,
      decidedAt: iso(row.decidedAt),
      comment: row.comment,
      signature: row.signerName
        ? {
            signerName: row.signerName,
            signerRole: row.signerRole ?? "—",
            signedAt: row.signedAt?.toISOString() ?? new Date().toISOString(),
            evidenceHash: row.evidenceHash ?? "",
          }
        : null,
    })),
    conclusion: buildConclusion(summary),
  };
}

export async function generateWorkOrderReport(
  actor: Actor,
  workOrderId: string,
): Promise<
  | { ok: true; reportId: string; versionId: string; reportNumber: string }
  | { ok: false; error: string }
> {
  if (!can(actor, PERMISSIONS.REPORT_GENERATE)) {
    return { ok: false, error: "Vous n'êtes pas autorisé à générer un rapport." };
  }

  const snapshot = await buildWorkOrderReportSnapshot(actor, workOrderId);
  if (!snapshot) return { ok: false, error: "Intervention introuvable ou hors périmètre." };
  if (snapshot.workOrder.status !== "validated" && snapshot.workOrder.status !== "closed") {
    return {
      ok: false,
      error: "L'intervention doit être validée avant la génération du rapport.",
    };
  }

  const existingReportRows = await db
    .select({ reportNumber: reports.reportNumber })
    .from(reports)
    .where(
      and(
        eq(reports.organizationId, actor.organizationId),
        eq(reports.workOrderId, workOrderId),
      ),
    )
    .limit(1);

  let reportNumber: string;
  if (existingReportRows[0]) {
    reportNumber = existingReportRows[0].reportNumber;
  } else {
    const year = new Date().getFullYear();
    const countRows = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(reports)
      .where(
        and(
          eq(reports.organizationId, actor.organizationId),
          sql`${reports.reportNumber} LIKE ${`RPT-${year}-%`}`,
        ),
      );
    reportNumber = `RPT-${year}-${String((countRows[0]?.count ?? 0) + 1).padStart(4, "0")}`;
  }
  snapshot.reportNumber = reportNumber;
  snapshot.generatedAt = new Date().toISOString();
  snapshot.generatedByName = actor.name;

  const pdfBytes = await buildReportPdf(snapshot);
  const stored = await storeBuffer({
    buffer: Buffer.from(pdfBytes),
    organizationId: actor.organizationId,
    mimeType: "application/pdf",
    fileName: `${reportNumber}.pdf`,
    extension: "pdf",
  });

  try {
    const result = await db.transaction(async (tx) => {
      const existingRows = await tx
        .select({
          id: reports.id,
          currentVersion: reports.currentVersion,
        })
        .from(reports)
        .where(
          and(
            eq(reports.organizationId, actor.organizationId),
            eq(reports.workOrderId, workOrderId),
          ),
        )
        .limit(1);

      const now = new Date();
      let reportId: string;
      let versionNumber: number;

      if (existingRows[0]) {
        reportId = existingRows[0].id;
        versionNumber = existingRows[0].currentVersion + 1;
        await tx
          .update(reports)
          .set({
            status: "archived",
            currentVersion: versionNumber,
            archivedAt: now,
            updatedAt: now,
          })
          .where(eq(reports.id, reportId));
      } else {
        const [created] = await tx
          .insert(reports)
          .values({
            organizationId: actor.organizationId,
            workOrderId,
            reportNumber,
            status: "archived",
            currentVersion: 1,
            archivedAt: now,
          })
          .returning({ id: reports.id });
        reportId = created.id;
        versionNumber = 1;
      }

      const [version] = await tx
        .insert(reportVersions)
        .values({
          reportId,
          versionNumber,
          storageKey: stored.storageKey,
          sha256: stored.sha256,
          snapshot,
          generatedBy: actor.userId,
          generatedAt: now,
          isArchived: true,
        })
        .returning({ id: reportVersions.id });

      await writeAuditTx(tx, {
        organizationId: actor.organizationId,
        actorId: actor.userId,
        action: "create",
        entityType: "report_version",
        entityId: version.id,
        after: {
          workOrderId,
          reportNumber,
          versionNumber,
          sha256: stored.sha256,
        },
      });

      return { reportId, versionId: version.id };
    });

    return { ok: true, ...result, reportNumber };
  } catch (error) {
    await deleteDocument(stored.storageKey);
    return {
      ok: false,
      error: error instanceof Error ? error.message : "Génération du rapport impossible.",
    };
  }
}

export async function getReportList(actor: Actor): Promise<ReportListItem[]> {
  if (!can(actor, PERMISSIONS.REPORT_READ)) return [];
  const workOrderScope = await getWorkOrderScopeCondition(actor);
  const reportRows = await db
    .select({
      id: reports.id,
      reportNumber: reports.reportNumber,
      status: reports.status,
      currentVersion: reports.currentVersion,
      workOrderId: reports.workOrderId,
      workOrderReference: workOrders.reference,
      workOrderTitle: workOrders.title,
      customerName: customers.name,
      siteName: sites.name,
      archivedAt: reports.archivedAt,
    })
    .from(reports)
    .innerJoin(workOrders, eq(reports.workOrderId, workOrders.id))
    .innerJoin(customers, eq(workOrders.customerId, customers.id))
    .innerJoin(sites, eq(workOrders.siteId, sites.id))
    .where(and(eq(reports.organizationId, actor.organizationId), workOrderScope))
    .orderBy(desc(reports.updatedAt));

  const reportIds = reportRows.map((row) => row.id);
  const versionRows = reportIds.length
    ? await db
        .select({
          id: reportVersions.id,
          reportId: reportVersions.reportId,
          versionNumber: reportVersions.versionNumber,
          sha256: reportVersions.sha256,
          generatedAt: reportVersions.generatedAt,
          isArchived: reportVersions.isArchived,
          generatedByName: users.name,
        })
        .from(reportVersions)
        .leftJoin(users, eq(reportVersions.generatedBy, users.id))
        .where(inArray(reportVersions.reportId, reportIds))
        .orderBy(desc(reportVersions.versionNumber))
    : [];

  return reportRows.map((report) => ({
    ...report,
    versions: versionRows
      .filter((version) => version.reportId === report.id)
      .map((version) => ({
        id: version.id,
        versionNumber: version.versionNumber,
        sha256: version.sha256,
        generatedAt: version.generatedAt,
        isArchived: version.isArchived,
        generatedByName: version.generatedByName,
      })),
  }));
}

export async function getReportsForWorkOrder(actor: Actor, workOrderId: string) {
  const list = await getReportList(actor);
  return list.find((report) => report.workOrderId === workOrderId) ?? null;
}

export async function getReportDownload(actor: Actor, versionId: string) {
  if (!can(actor, PERMISSIONS.REPORT_READ)) return null;
  const scope = await getVisibleSiteIds(actor);
  const rows = await db
    .select({
      storageKey: reportVersions.storageKey,
      versionNumber: reportVersions.versionNumber,
      sha256: reportVersions.sha256,
      reportNumber: reports.reportNumber,
      workOrderId: reports.workOrderId,
      siteId: workOrders.siteId,
    })
    .from(reportVersions)
    .innerJoin(reports, eq(reportVersions.reportId, reports.id))
    .innerJoin(workOrders, eq(reports.workOrderId, workOrders.id))
    .where(
      and(
        eq(reportVersions.id, versionId),
        eq(reports.organizationId, actor.organizationId),
      ),
    )
    .limit(1);

  const row = rows[0];
  if (!row) return null;
  if (!scope.all && !scope.ids.includes(row.siteId)) return null;
  return row;
}

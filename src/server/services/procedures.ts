import { and, desc, eq, inArray, sql } from "drizzle-orm";
import { db } from "@/db";
import {
  attachments,
  checklistItems,
  checklists,
  equipment,
  equipmentCategories,
  procedureDocuments,
  procedureSteps,
  procedureVersions,
  procedures,
  users,
  workOrderEquipment,
  workOrders,
} from "@/db/schema";
import { PERMISSIONS } from "@/lib/permissions";
import { can } from "@/server/auth/actor";
import type { Actor } from "@/server/auth/actor";
import { getVisibleSiteIds } from "@/server/auth/scope";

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
      categoryName: equipmentCategories.name,
      createdAt: procedures.createdAt,
      updatedAt: procedures.updatedAt,
    })
    .from(procedures)
    .leftJoin(equipmentCategories, eq(procedures.equipmentCategoryId, equipmentCategories.id))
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
    summary: string | null;
    applicationDate: string | null;
    publishedAt: Date | null;
    archivedAt: Date | null;
    createdAt: Date;
    authorName: string | null;
    validatorName: string | null;
    categoryName: string | null;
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
      summary: procedureVersions.summary,
      applicationDate: procedureVersions.applicationDate,
      publishedAt: procedureVersions.publishedAt,
      archivedAt: procedureVersions.archivedAt,
      createdAt: procedureVersions.createdAt,
      authorName: users.name,
      validatorName: sql<string | null>`(select u.name from users u where u.id = ${procedureVersions.validatorId})`,
      categoryName: equipmentCategories.name,
    })
    .from(procedureVersions)
    .innerJoin(procedures, eq(procedureVersions.procedureId, procedures.id))
    .leftJoin(users, eq(procedureVersions.authorId, users.id))
    .leftJoin(equipmentCategories, eq(procedures.equipmentCategoryId, equipmentCategories.id))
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

  const [steps, documents] = await Promise.all([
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
      })
      .from(procedureSteps)
      .where(eq(procedureSteps.procedureVersionId, versionId))
      .orderBy(procedureSteps.position),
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

  return { version, steps, documents };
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

export type ChecklistGenerationResult =
  | { ok: true; created: number; skipped: number; versionLabel: string }
  | { ok: false; error: string };

export async function generateChecklistsForWorkOrder(
  actor: Actor,
  workOrderId: string,
): Promise<ChecklistGenerationResult> {
  if (
    !can(actor, PERMISSIONS.WORK_ORDER_MANAGE) &&
    !can(actor, PERMISSIONS.PROCEDURE_MANAGE)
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
    })
    .from(workOrderEquipment)
    .innerJoin(equipment, eq(workOrderEquipment.equipmentId, equipment.id))
    .where(eq(workOrderEquipment.workOrderId, workOrderId));

  let version:
    | {
        id: string;
        versionNumber: number;
        procedureReference: string;
        procedureTitle: string;
        equipmentCategoryId: string | null;
      }
    | undefined;

  if (workOrder.procedureVersionId) {
    const rows = await db
      .select({
        id: procedureVersions.id,
        versionNumber: procedureVersions.versionNumber,
        procedureReference: procedures.reference,
        procedureTitle: procedures.title,
        equipmentCategoryId: procedures.equipmentCategoryId,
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
    if (rows[0]?.status === "published") version = rows[0];
  } else {
    const categoryIds = [...new Set(equipmentRows.map((row) => row.categoryId))];
    const conditions = [
      eq(procedures.organizationId, actor.organizationId),
      eq(procedures.interventionType, workOrder.type),
      eq(procedureVersions.status, "published"),
    ];
    if (categoryIds.length > 0) {
      conditions.push(inArray(procedures.equipmentCategoryId, categoryIds));
    }

    const rows = await db
      .select({
        id: procedureVersions.id,
        versionNumber: procedureVersions.versionNumber,
        procedureReference: procedures.reference,
        procedureTitle: procedures.title,
        equipmentCategoryId: procedures.equipmentCategoryId,
      })
      .from(procedureVersions)
      .innerJoin(procedures, eq(procedureVersions.procedureId, procedures.id))
      .where(and(...conditions))
      .orderBy(desc(procedureVersions.publishedAt), desc(procedureVersions.versionNumber))
      .limit(1);
    version = rows[0];
  }

  if (!version) {
    return {
      ok: false,
      error: "Aucune procédure publiée applicable à cette intervention et à ses équipements.",
    };
  }

  const steps = await db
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
    })
    .from(procedureSteps)
    .where(eq(procedureSteps.procedureVersionId, version.id))
    .orderBy(procedureSteps.position);

  if (steps.length === 0) {
    return { ok: false, error: "La procédure publiée ne contient aucune étape." };
  }

  const targetEquipment =
    version.equipmentCategoryId && equipmentRows.length > 0
      ? equipmentRows.filter((row) => row.categoryId === version.equipmentCategoryId)
      : equipmentRows;

  if (version.equipmentCategoryId && equipmentRows.length > 0 && targetEquipment.length === 0) {
    return {
      ok: false,
      error: "Aucun équipement de l'intervention ne correspond à la famille de la procédure.",
    };
  }

  const targets: Array<{ id: string | null; internalRef: string | null }> =
    targetEquipment.length > 0
      ? targetEquipment.map((row) => ({ id: row.id, internalRef: row.internalRef }))
      : [{ id: null, internalRef: null }];

  const existing = await db
    .select({ equipmentId: checklists.equipmentId })
    .from(checklists)
    .where(
      and(
        eq(checklists.workOrderId, workOrderId),
        eq(checklists.procedureVersionId, version.id),
      ),
    );
  const existingEquipment = new Set(existing.map((row) => row.equipmentId ?? "none"));

  let created = 0;
  let skipped = 0;

  await db.transaction(async (tx) => {
    for (const target of targets) {
      const key = target.id ?? "none";
      if (existingEquipment.has(key)) {
        skipped += 1;
        continue;
      }

      const [checklist] = await tx
        .insert(checklists)
        .values({
          workOrderId,
          equipmentId: target.id,
          procedureVersionId: version.id,
          status: "draft",
        })
        .returning({ id: checklists.id });

      await tx.insert(checklistItems).values(
        steps.map((step) => ({
          checklistId: checklist.id,
          procedureStepId: step.id,
          position: step.position,
          label: step.title,
          isMandatory: step.isMandatory,
          requiresMeasurement: step.requiresMeasurement,
          measurementUnit: step.measurementUnit,
          requiresPhoto: step.requiresPhoto,
          requiresSignature: step.requiresSignature,
          snapshot: {
            description: step.description,
            criteria: step.criteria,
            controlType: step.controlType,
            procedureReference: version.procedureReference,
            procedureTitle: version.procedureTitle,
            versionNumber: version.versionNumber,
            equipmentRef: target.internalRef,
            fictional: true,
          },
        })),
      );
      created += 1;
    }
  });

  return {
    ok: true,
    created,
    skipped,
    versionLabel: `${version.procedureReference} v${version.versionNumber}`,
  };
}

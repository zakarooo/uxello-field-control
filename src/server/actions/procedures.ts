"use server";

import { and, desc, eq, ne, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/db";
import {
  attachments,
  equipmentCategories,
  procedureDocuments,
  procedureSteps,
  procedureVersions,
  procedures,
} from "@/db/schema";
import { PERMISSIONS } from "@/lib/permissions";
import {
  equipmentCategoryFormSchema,
  formObject,
  procedureFormSchema,
  procedureStepFormSchema,
  procedureVersionFormSchema,
} from "@/lib/validation";
import { requireActor, requirePermission } from "@/server/auth/actor";
import { writeAudit } from "@/server/audit";
import { generateChecklistsForWorkOrder } from "@/server/services/procedures";
import { deleteDocument, storeDocument } from "@/server/storage/local";

function fail(path: string, message: string): never {
  const separator = path.includes("?") ? "&" : "?";
  redirect(`${path}${separator}error=${encodeURIComponent(message)}`);
}

function firstError(error: { issues: Array<{ message: string }> }): string {
  return error.issues[0]?.message ?? "Données invalides.";
}

function buildStepAutomation(data: {
  conditionType?: "always" | "previous_result" | "equipment_status";
  conditionStepPosition?: string;
  conditionResult?: "conforme" | "non_conforme" | "non_applicable" | "non_teste";
  conditionEquipmentStatus?: string;
  conditionLabel?: string | null;
  commentConforme?: string | null;
  commentNonConforme?: string | null;
  commentNonApplicable?: string | null;
  commentNonTeste?: string | null;
}): { rule: Record<string, unknown> | null; label: string | null; templates?: Record<string, string>; error?: string } {
  let rule: Record<string, unknown> | null = null;
  if (data.conditionType === "previous_result") {
    const position = Number(data.conditionStepPosition);
    if (!Number.isInteger(position) || position < 1) {
      return { rule: null, label: null, error: "Position du contrôle précédent invalide." };
    }
    if (!data.conditionResult) {
      return { rule: null, label: null, error: "Résultat attendu du contrôle précédent requis." };
    }
    rule = {
      type: "previous_result",
      stepPosition: position,
      operator: "equals",
      value: data.conditionResult,
      label: data.conditionLabel ?? undefined,
    };
  } else if (data.conditionType === "equipment_status") {
    if (!data.conditionEquipmentStatus) {
      return { rule: null, label: null, error: "État d'équipement attendu requis." };
    }
    rule = {
      type: "equipment_status",
      operator: "equals",
      value: data.conditionEquipmentStatus,
      label: data.conditionLabel ?? undefined,
    };
  }

  const entries = [
    ["conforme", data.commentConforme],
    ["non_conforme", data.commentNonConforme],
    ["non_applicable", data.commentNonApplicable],
    ["non_teste", data.commentNonTeste],
  ].filter((entry): entry is [string, string] => Boolean(entry[1]));

  return {
    rule,
    label: data.conditionLabel ?? null,
    templates: entries.length > 0 ? Object.fromEntries(entries) : undefined,
  };
}

async function audit(
  actor: Awaited<ReturnType<typeof requireActor>>,
  action: "create" | "update" | "validate",
  entityType: string,
  entityId: string,
  after: Record<string, unknown>,
  before?: Record<string, unknown>,
) {
  await writeAudit({
    organizationId: actor.organizationId,
    actorId: actor.userId,
    action,
    entityType,
    entityId,
    before: before ?? null,
    after,
  }).catch((error) => console.error("Audit procédure échoué", error));
}

function revalidateProcedure(procedureId: string, versionId?: string) {
  revalidatePath("/procedures");
  revalidatePath(`/procedures/${procedureId}`);
  if (versionId) revalidatePath(`/procedures/${procedureId}/versions/${versionId}`);
  revalidatePath(`/procedures/${procedureId}/edit`);
}

async function loadVersion(versionId: string) {
  const actor = await requireActor();
  const rows = await db
    .select({
      id: procedureVersions.id,
      status: procedureVersions.status,
      procedureId: procedures.id,
      procedureReference: procedures.reference,
      organizationId: procedures.organizationId,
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
  return { actor, version: rows[0] };
}

const editableStatuses = new Set(["draft", "in_review"]);

/* -------------------------------------------------------------------------- */
/* Procédures                                                                 */
/* -------------------------------------------------------------------------- */

export async function createProcedureAction(formData: FormData): Promise<void> {
  const actor = await requireActor();
  requirePermission(actor, PERMISSIONS.PROCEDURE_MANAGE);
  const parsed = procedureFormSchema.safeParse(formObject(formData));
  if (!parsed.success) fail("/procedures/new", firstError(parsed.error));

  if (parsed.data.equipmentCategoryId) {
    const category = await db
      .select({ id: equipmentCategories.id })
      .from(equipmentCategories)
      .where(
        and(
          eq(equipmentCategories.id, parsed.data.equipmentCategoryId),
          eq(equipmentCategories.organizationId, actor.organizationId),
        ),
      )
      .limit(1);
    if (!category[0]) fail("/procedures/new", "Famille d'équipement invalide.");
  }

  const [created] = await db
    .insert(procedures)
    .values({
      organizationId: actor.organizationId,
      reference: parsed.data.reference,
      title: parsed.data.title,
      equipmentCategoryId: parsed.data.equipmentCategoryId,
      interventionType: parsed.data.interventionType,
      status: "draft",
      createdBy: actor.userId,
    })
    .returning({ id: procedures.id });

  const [version] = await db
    .insert(procedureVersions)
    .values({
      procedureId: created.id,
      versionNumber: 1,
      status: "draft",
      authorId: actor.userId,
      summary: "Version initiale.",
    })
    .returning({ id: procedureVersions.id });

  await audit(actor, "create", "procedure", created.id, {
    ...parsed.data,
    versionId: version.id,
  });
  revalidateProcedure(created.id, version.id);
  redirect(`/procedures/${created.id}/versions/${version.id}`);
}

export async function updateProcedureAction(formData: FormData): Promise<void> {
  const actor = await requireActor();
  requirePermission(actor, PERMISSIONS.PROCEDURE_MANAGE);
  const procedureId = String(formData.get("procedureId") ?? "");
  const parsed = procedureFormSchema.safeParse(formObject(formData));
  if (!parsed.success) fail(`/procedures/${procedureId}/edit`, firstError(parsed.error));

  const existing = await db
    .select()
    .from(procedures)
    .where(and(eq(procedures.id, procedureId), eq(procedures.organizationId, actor.organizationId)))
    .limit(1);
  if (!existing[0]) redirect("/forbidden");

  if (parsed.data.equipmentCategoryId) {
    const category = await db
      .select({ id: equipmentCategories.id })
      .from(equipmentCategories)
      .where(
        and(
          eq(equipmentCategories.id, parsed.data.equipmentCategoryId),
          eq(equipmentCategories.organizationId, actor.organizationId),
        ),
      )
      .limit(1);
    if (!category[0]) fail(`/procedures/${procedureId}/edit`, "Famille d'équipement invalide.");
  }

  await db
    .update(procedures)
    .set({
      reference: parsed.data.reference,
      title: parsed.data.title,
      equipmentCategoryId: parsed.data.equipmentCategoryId,
      interventionType: parsed.data.interventionType,
      updatedAt: new Date(),
    })
    .where(eq(procedures.id, procedureId));

  await audit(actor, "update", "procedure", procedureId, { ...parsed.data }, {
    reference: existing[0].reference,
    title: existing[0].title,
  });
  revalidateProcedure(procedureId);
  redirect(`/procedures/${procedureId}`);
}

/* -------------------------------------------------------------------------- */
/* Versions                                                                   */
/* -------------------------------------------------------------------------- */

export async function createProcedureVersionAction(formData: FormData): Promise<void> {
  const actor = await requireActor();
  requirePermission(actor, PERMISSIONS.PROCEDURE_MANAGE);
  const procedureId = String(formData.get("procedureId") ?? "");

  const procedure = await db
    .select({ id: procedures.id, reference: procedures.reference })
    .from(procedures)
    .where(and(eq(procedures.id, procedureId), eq(procedures.organizationId, actor.organizationId)))
    .limit(1);
  if (!procedure[0]) redirect("/forbidden");

  const latest = await db
    .select({ id: procedureVersions.id, versionNumber: procedureVersions.versionNumber })
    .from(procedureVersions)
    .where(eq(procedureVersions.procedureId, procedureId))
    .orderBy(desc(procedureVersions.versionNumber))
    .limit(1);

  const nextVersion = (latest[0]?.versionNumber ?? 0) + 1;

  const [created] = await db
    .insert(procedureVersions)
    .values({
      procedureId,
      versionNumber: nextVersion,
      status: "draft",
      authorId: actor.userId,
      summary: latest[0]
        ? `Nouvelle version basée sur la version ${latest[0].versionNumber}.`
        : "Version initiale.",
    })
    .returning({ id: procedureVersions.id });

  if (latest[0]) {
    const previousSteps = await db
      .select()
      .from(procedureSteps)
      .where(eq(procedureSteps.procedureVersionId, latest[0].id))
      .orderBy(procedureSteps.position);

    if (previousSteps.length > 0) {
      await db.insert(procedureSteps).values(
        previousSteps.map((step) => ({
          procedureVersionId: created.id,
          position: step.position,
          title: step.title,
          description: step.description,
          criteria: step.criteria,
          controlType: step.controlType,
          isMandatory: step.isMandatory,
          requiresMeasurement: step.requiresMeasurement,
          measurementUnit: step.measurementUnit,
          requiresPhoto: step.requiresPhoto,
          requiresSignature: step.requiresSignature,
        })),
      );
    }
  }

  await audit(actor, "create", "procedure_version", created.id, {
    procedureId,
    versionNumber: nextVersion,
  });
  revalidateProcedure(procedureId, created.id);
  redirect(`/procedures/${procedureId}/versions/${created.id}`);
}

export async function updateProcedureVersionAction(formData: FormData): Promise<void> {
  const versionId = String(formData.get("versionId") ?? "");
  const { actor, version } = await loadVersion(versionId);
  requirePermission(actor, PERMISSIONS.PROCEDURE_MANAGE);
  if (!version) redirect("/forbidden");
  if (!editableStatuses.has(version.status)) {
    fail(`/procedures/${version.procedureId}/versions/${versionId}`, "Cette version n'est plus modifiable.");
  }

  const parsed = procedureVersionFormSchema.safeParse(formObject(formData));
  if (!parsed.success) {
    fail(`/procedures/${version.procedureId}/versions/${versionId}`, firstError(parsed.error));
  }

  await db
    .update(procedureVersions)
    .set({
      summary: parsed.data.summary,
      applicationDate: parsed.data.applicationDate,
      updatedAt: new Date(),
    })
    .where(eq(procedureVersions.id, versionId));

  await audit(actor, "update", "procedure_version", versionId, { ...parsed.data });
  revalidateProcedure(version.procedureId, versionId);
  redirect(`/procedures/${version.procedureId}/versions/${versionId}`);
}

export async function transitionProcedureVersionAction(formData: FormData): Promise<void> {
  const versionId = String(formData.get("versionId") ?? "");
  const transition = String(formData.get("transition") ?? "");
  const { actor, version } = await loadVersion(versionId);
  requirePermission(actor, PERMISSIONS.PROCEDURE_MANAGE);
  if (!version) redirect("/forbidden");

  const path = `/procedures/${version.procedureId}/versions/${versionId}`;

  if (transition === "submit") {
    if (version.status !== "draft") fail(path, "Seule une version brouillon peut être soumise en revue.");
    await db
      .update(procedureVersions)
      .set({ status: "in_review", updatedAt: new Date() })
      .where(eq(procedureVersions.id, versionId));
    await audit(actor, "update", "procedure_version", versionId, { status: "in_review" });
  } else if (transition === "validate") {
    if (version.status !== "in_review") fail(path, "Seule une version en revue peut être validée.");
    await db
      .update(procedureVersions)
      .set({
        status: "validated",
        validatorId: actor.userId,
        updatedAt: new Date(),
      })
      .where(eq(procedureVersions.id, versionId));
    await audit(actor, "validate", "procedure_version", versionId, { status: "validated" });
  } else if (transition === "publish") {
    if (version.status !== "validated") fail(path, "Seule une version validée peut être publiée.");
    const stepCount = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(procedureSteps)
      .where(eq(procedureSteps.procedureVersionId, versionId));
    if ((stepCount[0]?.count ?? 0) === 0) fail(path, "Ajoutez au moins une étape avant publication.");

    await db.transaction(async (tx) => {
      await tx
        .update(procedureVersions)
        .set({ status: "archived", archivedAt: new Date(), updatedAt: new Date() })
        .where(
          and(
            eq(procedureVersions.procedureId, version.procedureId),
            eq(procedureVersions.status, "published"),
            ne(procedureVersions.id, versionId),
          ),
        );
      await tx
        .update(procedureVersions)
        .set({
          status: "published",
          publishedAt: new Date(),
          validatorId: actor.userId,
          updatedAt: new Date(),
        })
        .where(eq(procedureVersions.id, versionId));
      await tx
        .update(procedures)
        .set({ status: "published", updatedAt: new Date() })
        .where(eq(procedures.id, version.procedureId));
    });
    await audit(actor, "validate", "procedure_version", versionId, { status: "published" });
  } else if (transition === "archive") {
    if (version.status !== "published") fail(path, "Seule une version publiée peut être archivée.");
    await db
      .update(procedureVersions)
      .set({ status: "archived", archivedAt: new Date(), updatedAt: new Date() })
      .where(eq(procedureVersions.id, versionId));
    await db
      .update(procedures)
      .set({ status: "archived", updatedAt: new Date() })
      .where(eq(procedures.id, version.procedureId));
    await audit(actor, "update", "procedure_version", versionId, { status: "archived" });
  } else {
    fail(path, "Transition inconnue.");
  }

  revalidateProcedure(version.procedureId, versionId);
  redirect(path);
}

/* -------------------------------------------------------------------------- */
/* Étapes                                                                     */
/* -------------------------------------------------------------------------- */

export async function addProcedureStepAction(formData: FormData): Promise<void> {
  const versionId = String(formData.get("versionId") ?? "");
  const { actor, version } = await loadVersion(versionId);
  requirePermission(actor, PERMISSIONS.PROCEDURE_MANAGE);
  if (!version) redirect("/forbidden");
  const path = `/procedures/${version.procedureId}/versions/${versionId}`;
  if (!editableStatuses.has(version.status)) fail(path, "Cette version n'est plus modifiable.");

  const parsed = procedureStepFormSchema.safeParse(formObject(formData));
  if (!parsed.success) fail(path, firstError(parsed.error));

  const maxPosition = await db
    .select({ position: procedureSteps.position })
    .from(procedureSteps)
    .where(eq(procedureSteps.procedureVersionId, versionId))
    .orderBy(desc(procedureSteps.position))
    .limit(1);

  const nextPosition = (maxPosition[0]?.position ?? 0) + 1;
  const automation = buildStepAutomation(parsed.data);
  if (automation.error) fail(path, automation.error);
  if (
    automation.rule?.type === "previous_result" &&
    Number(automation.rule.stepPosition) >= nextPosition
  ) {
    fail(path, "Un contrôle conditionnel doit référencer une étape précédente.");
  }

  const [created] = await db
    .insert(procedureSteps)
    .values({
      procedureVersionId: versionId,
      position: nextPosition,
      title: parsed.data.title,
      description: parsed.data.description,
      criteria: parsed.data.criteria,
      controlType: parsed.data.controlType,
      isMandatory: parsed.data.isMandatory,
      requiresMeasurement: parsed.data.requiresMeasurement,
      measurementUnit: parsed.data.measurementUnit,
      requiresPhoto: parsed.data.requiresPhoto,
      requiresSignature: parsed.data.requiresSignature,
      conditionRule: automation.rule,
      conditionLabel: automation.label,
      commentTemplates: automation.templates,
    })
    .returning({ id: procedureSteps.id });

  await audit(actor, "create", "procedure_step", created.id, { ...parsed.data });
  revalidateProcedure(version.procedureId, versionId);
  redirect(path);
}

export async function updateProcedureStepAction(formData: FormData): Promise<void> {
  const stepId = String(formData.get("stepId") ?? "");
  const versionId = String(formData.get("versionId") ?? "");
  const { actor, version } = await loadVersion(versionId);
  requirePermission(actor, PERMISSIONS.PROCEDURE_MANAGE);
  if (!version) redirect("/forbidden");
  const path = `/procedures/${version.procedureId}/versions/${versionId}`;
  if (!editableStatuses.has(version.status)) fail(path, "Cette version n'est plus modifiable.");

  const parsed = procedureStepFormSchema.safeParse(formObject(formData));
  if (!parsed.success) fail(path, firstError(parsed.error));

  const current = await db
    .select({ position: procedureSteps.position })
    .from(procedureSteps)
    .where(and(eq(procedureSteps.id, stepId), eq(procedureSteps.procedureVersionId, versionId)))
    .limit(1);
  if (!current[0]) fail(path, "Étape introuvable.");

  const automation = buildStepAutomation(parsed.data);
  if (automation.error) fail(path, automation.error);
  if (
    automation.rule?.type === "previous_result" &&
    Number(automation.rule.stepPosition) >= current[0].position
  ) {
    fail(path, "Un contrôle conditionnel doit référencer une étape précédente.");
  }

  await db
    .update(procedureSteps)
    .set({
      title: parsed.data.title,
      description: parsed.data.description,
      criteria: parsed.data.criteria,
      controlType: parsed.data.controlType,
      isMandatory: parsed.data.isMandatory,
      requiresMeasurement: parsed.data.requiresMeasurement,
      measurementUnit: parsed.data.measurementUnit,
      requiresPhoto: parsed.data.requiresPhoto,
      requiresSignature: parsed.data.requiresSignature,
      conditionRule: automation.rule,
      conditionLabel: automation.label,
      commentTemplates: automation.templates,
    })
    .where(and(eq(procedureSteps.id, stepId), eq(procedureSteps.procedureVersionId, versionId)));

  await audit(actor, "update", "procedure_step", stepId, { ...parsed.data });
  revalidateProcedure(version.procedureId, versionId);
  redirect(path);
}

export async function deleteProcedureStepAction(formData: FormData): Promise<void> {
  const stepId = String(formData.get("stepId") ?? "");
  const versionId = String(formData.get("versionId") ?? "");
  const { actor, version } = await loadVersion(versionId);
  requirePermission(actor, PERMISSIONS.PROCEDURE_MANAGE);
  if (!version) redirect("/forbidden");
  const path = `/procedures/${version.procedureId}/versions/${versionId}`;
  if (!editableStatuses.has(version.status)) fail(path, "Cette version n'est plus modifiable.");

  await db.transaction(async (tx) => {
    await tx
      .delete(procedureSteps)
      .where(and(eq(procedureSteps.id, stepId), eq(procedureSteps.procedureVersionId, versionId)));
    const remaining = await tx
      .select({ id: procedureSteps.id })
      .from(procedureSteps)
      .where(eq(procedureSteps.procedureVersionId, versionId))
      .orderBy(procedureSteps.position);
    for (const [index, step] of remaining.entries()) {
      await tx
        .update(procedureSteps)
        .set({ position: index + 1 })
        .where(eq(procedureSteps.id, step.id));
    }
  });

  await audit(actor, "update", "procedure_version", versionId, { deletedStepId: stepId });
  revalidateProcedure(version.procedureId, versionId);
  redirect(path);
}

/* -------------------------------------------------------------------------- */
/* Documents de procédure                                                     */
/* -------------------------------------------------------------------------- */

export async function uploadProcedureDocumentAction(formData: FormData): Promise<void> {
  const versionId = String(formData.get("versionId") ?? "");
  const { actor, version } = await loadVersion(versionId);
  requirePermission(actor, PERMISSIONS.PROCEDURE_MANAGE);
  if (!version) redirect("/forbidden");
  const path = `/procedures/${version.procedureId}/versions/${versionId}`;
  if (!editableStatuses.has(version.status)) fail(path, "Cette version n'est plus modifiable.");

  const title = String(formData.get("title") ?? "").trim();
  const documentType = String(formData.get("documentType") ?? "").trim();
  if (title.length < 2) fail(path, "Titre du document requis.");
  if (documentType.length < 2) fail(path, "Type de document requis.");

  const file = formData.get("file");
  if (!(file instanceof File)) fail(path, "Aucun fichier fourni.");

  let stored;
  try {
    stored = await storeDocument(file, actor.organizationId);
  } catch (error) {
    fail(path, error instanceof Error ? error.message : "Fichier invalide.");
  }

  try {
    const [attachment] = await db
      .insert(attachments)
      .values({
        organizationId: actor.organizationId,
        uploadedBy: actor.userId,
        kind: "document",
        fileName: stored.fileName,
        storageKey: stored.storageKey,
        mimeType: stored.mimeType,
        sizeBytes: stored.sizeBytes,
        sha256: stored.sha256,
      })
      .returning({ id: attachments.id });

    const [link] = await db
      .insert(procedureDocuments)
      .values({
        procedureVersionId: versionId,
        attachmentId: attachment.id,
        title,
        documentType,
      })
      .returning({ id: procedureDocuments.id });

    await audit(actor, "create", "procedure_document", link.id, {
      versionId,
      title,
      fileName: stored.fileName,
    });
  } catch {
    await deleteDocument(stored.storageKey);
    fail(path, "Impossible d'enregistrer le document.");
  }

  revalidateProcedure(version.procedureId, versionId);
  redirect(`${path}?upload=ok`);
}

/* -------------------------------------------------------------------------- */
/* Familles d'équipements                                                     */
/* -------------------------------------------------------------------------- */

export async function createEquipmentCategoryAction(formData: FormData): Promise<void> {
  const actor = await requireActor();
  requirePermission(actor, PERMISSIONS.PROCEDURE_MANAGE);
  const parsed = equipmentCategoryFormSchema.safeParse(formObject(formData));
  if (!parsed.success) fail("/procedures/categories", firstError(parsed.error));

  const [created] = await db
    .insert(equipmentCategories)
    .values({
      organizationId: actor.organizationId,
      code: parsed.data.code,
      name: parsed.data.name,
      family: parsed.data.family,
      description: parsed.data.description,
    })
    .returning({ id: equipmentCategories.id });

  await audit(actor, "create", "equipment_category", created.id, { ...parsed.data });
  revalidatePath("/procedures/categories");
  revalidatePath("/equipment");
  redirect("/procedures/categories");
}

export async function updateEquipmentCategoryAction(formData: FormData): Promise<void> {
  const actor = await requireActor();
  requirePermission(actor, PERMISSIONS.PROCEDURE_MANAGE);
  const categoryId = String(formData.get("categoryId") ?? "");
  const parsed = equipmentCategoryFormSchema.safeParse(formObject(formData));
  if (!parsed.success) fail("/procedures/categories", firstError(parsed.error));

  const existing = await db
    .select()
    .from(equipmentCategories)
    .where(
      and(
        eq(equipmentCategories.id, categoryId),
        eq(equipmentCategories.organizationId, actor.organizationId),
      ),
    )
    .limit(1);
  if (!existing[0]) redirect("/forbidden");

  await db
    .update(equipmentCategories)
    .set({
      code: parsed.data.code,
      name: parsed.data.name,
      family: parsed.data.family,
      description: parsed.data.description,
      updatedAt: new Date(),
    })
    .where(eq(equipmentCategories.id, categoryId));

  await audit(actor, "update", "equipment_category", categoryId, { ...parsed.data }, {
    code: existing[0].code,
    name: existing[0].name,
  });
  revalidatePath("/procedures/categories");
  revalidatePath("/equipment");
  redirect("/procedures/categories");
}

/* -------------------------------------------------------------------------- */
/* Génération de checklists                                                   */
/* -------------------------------------------------------------------------- */

export async function generateChecklistsAction(formData: FormData): Promise<void> {
  const actor = await requireActor();
  const workOrderId = String(formData.get("workOrderId") ?? "");
  const result = await generateChecklistsForWorkOrder(actor, workOrderId);
  if (!result.ok) fail(`/work-orders/${workOrderId}`, result.error);
  if (result.created === 0 && result.missing.length > 0) {
    fail(
      `/work-orders/${workOrderId}`,
      `Aucune checklist créée. ${result.missing
        .slice(0, 3)
        .map((item) => `${item.internalRef} (${item.categoryName})`)
        .join(", ")}${result.missing.length > 3 ? "…" : ""}`,
    );
  }

  await audit(actor, "create", "checklists", workOrderId, {
    created: result.created,
    skipped: result.skipped,
    generated: result.generated.map((item) => item.versionLabel),
    missing: result.missing.map((item) => item.internalRef),
  });
  revalidatePath(`/work-orders/${workOrderId}`);
  redirect(
    `/work-orders/${workOrderId}?generated=${result.created}&skipped=${result.skipped}&missing=${result.missing.length}`,
  );
}

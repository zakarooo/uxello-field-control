"use server";

import { and, eq, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/db";
import {
  equipment,
  procedurePhases,
  procedureResources,
  procedureRisks,
  procedureSafetyMeasures,
  procedureVersions,
  procedures,
} from "@/db/schema";
import {
  formObject,
  procedureModeContentSchema,
  procedurePhaseFormSchema,
  procedureResourceFormSchema,
  procedureRiskFormSchema,
  procedureSafetyMeasureFormSchema,
} from "@/lib/validation";
import { requireActor } from "@/server/auth/actor";
import { writeAuditTx } from "@/server/audit";
import {
  canAuthorProcedure,
  EDITABLE_PROCEDURE_STATUSES,
} from "@/lib/procedure-workflow";

function fail(path: string, message: string): never {
  const separator = path.includes("?") ? "&" : "?";
  redirect(`${path}${separator}error=${encodeURIComponent(message)}`);
}

function firstError(error: { issues: Array<{ message: string }> }): string {
  return error.issues[0]?.message ?? "Données invalides.";
}

function revalidateVersion(procedureId: string, versionId: string) {
  revalidatePath(`/procedures/${procedureId}`);
  revalidatePath(`/procedures/${procedureId}/versions/${versionId}`);
}

async function loadEditableVersion(
  actor: Awaited<ReturnType<typeof requireActor>>,
  versionId: string,
) {
  const rows = await db
    .select({
      id: procedureVersions.id,
      procedureId: procedures.id,
      status: procedureVersions.status,
      versionNumber: procedureVersions.versionNumber,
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
  if (!version) redirect("/forbidden");
  const path = `/procedures/${version.procedureId}/versions/${version.id}`;
  if (!canAuthorProcedure(actor)) redirect("/forbidden");
  if (!EDITABLE_PROCEDURE_STATUSES.has(version.status)) {
    fail(path, "Cette version n'est plus modifiable. Créez une nouvelle version.");
  }
  return { ...version, path };
}

async function nextPosition(
  table: typeof procedurePhases | typeof procedureRisks | typeof procedureSafetyMeasures,
  versionId: string,
): Promise<number> {
  const [row] = await db
    .select({ max: sql<number>`coalesce(max(${table.position}), 0)::int` })
    .from(table)
    .where(eq(table.procedureVersionId, versionId));
  return (row?.max ?? 0) + 1;
}

async function assertPhaseBelongsToVersion(phaseId: string | null, versionId: string) {
  if (!phaseId) return;
  const rows = await db
    .select({ id: procedurePhases.id })
    .from(procedurePhases)
    .where(
      and(
        eq(procedurePhases.id, phaseId),
        eq(procedurePhases.procedureVersionId, versionId),
      ),
    )
    .limit(1);
  if (!rows[0]) throw new Error("Phase invalide.");
}

async function assertEquipmentInOrganization(
  equipmentId: string | null,
  organizationId: string,
) {
  if (!equipmentId) return;
  const rows = await db
    .select({ id: equipment.id })
    .from(equipment)
    .where(
      and(eq(equipment.id, equipmentId), eq(equipment.organizationId, organizationId)),
    )
    .limit(1);
  if (!rows[0]) throw new Error("Équipement invalide.");
}

/* -------------------------------------------------------------------------- */
/* Cadrage de la version                                                      */
/* -------------------------------------------------------------------------- */

export async function updateProcedureModeContentAction(formData: FormData): Promise<void> {
  const actor = await requireActor();
  const versionId = String(formData.get("versionId") ?? "");
  const version = await loadEditableVersion(actor, versionId);
  const parsed = procedureModeContentSchema.safeParse(formObject(formData));
  if (!parsed.success) fail(version.path, firstError(parsed.error));

  await db.transaction(async (tx) => {
    await tx
      .update(procedureVersions)
      .set({ ...parsed.data, updatedAt: new Date() })
      .where(eq(procedureVersions.id, versionId));
    await writeAuditTx(tx, {
      organizationId: actor.organizationId,
      actorId: actor.userId,
      action: "update",
      entityType: "procedure_version",
      entityId: versionId,
      after: { ...parsed.data },
    });
  });

  revalidateVersion(version.procedureId, versionId);
  redirect(version.path);
}

/* -------------------------------------------------------------------------- */
/* Phases                                                                     */
/* -------------------------------------------------------------------------- */

export async function addProcedurePhaseAction(formData: FormData): Promise<void> {
  const actor = await requireActor();
  const versionId = String(formData.get("versionId") ?? "");
  const version = await loadEditableVersion(actor, versionId);
  const parsed = procedurePhaseFormSchema.safeParse(formObject(formData));
  if (!parsed.success) fail(version.path, firstError(parsed.error));

  const existing = await db
    .select({ id: procedurePhases.id })
    .from(procedurePhases)
    .where(
      and(
        eq(procedurePhases.procedureVersionId, versionId),
        eq(procedurePhases.phase, parsed.data.phase),
      ),
    )
    .limit(1);
  if (existing[0]) fail(version.path, "Cette phase existe déjà pour cette version.");

  const position = parsed.data.position ?? (await nextPosition(procedurePhases, versionId));
  await db.transaction(async (tx) => {
    const [created] = await tx
      .insert(procedurePhases)
      .values({
        procedureVersionId: versionId,
        phase: parsed.data.phase,
        position,
        title: parsed.data.title,
        description: parsed.data.description,
        objective: parsed.data.objective,
      })
      .returning({ id: procedurePhases.id });
    await writeAuditTx(tx, {
      organizationId: actor.organizationId,
      actorId: actor.userId,
      action: "create",
      entityType: "procedure_phase",
      entityId: created.id,
      after: { versionId, ...parsed.data, position },
    });
  });

  revalidateVersion(version.procedureId, versionId);
  redirect(version.path);
}

export async function updateProcedurePhaseAction(formData: FormData): Promise<void> {
  const actor = await requireActor();
  const versionId = String(formData.get("versionId") ?? "");
  const phaseId = String(formData.get("phaseId") ?? "");
  const version = await loadEditableVersion(actor, versionId);
  const parsed = procedurePhaseFormSchema.safeParse(formObject(formData));
  if (!parsed.success) fail(version.path, firstError(parsed.error));

  await db.transaction(async (tx) => {
    const [updated] = await tx
      .update(procedurePhases)
      .set({
        phase: parsed.data.phase,
        title: parsed.data.title,
        description: parsed.data.description,
        objective: parsed.data.objective,
      })
      .where(
        and(
          eq(procedurePhases.id, phaseId),
          eq(procedurePhases.procedureVersionId, versionId),
        ),
      )
      .returning({ id: procedurePhases.id });
    if (!updated) throw new Error("Phase introuvable.");
    await writeAuditTx(tx, {
      organizationId: actor.organizationId,
      actorId: actor.userId,
      action: "update",
      entityType: "procedure_phase",
      entityId: phaseId,
      after: { ...parsed.data },
    });
  });

  revalidateVersion(version.procedureId, versionId);
  redirect(version.path);
}

export async function deleteProcedurePhaseAction(formData: FormData): Promise<void> {
  const actor = await requireActor();
  const versionId = String(formData.get("versionId") ?? "");
  const phaseId = String(formData.get("phaseId") ?? "");
  const version = await loadEditableVersion(actor, versionId);

  await db.transaction(async (tx) => {
    const [deleted] = await tx
      .delete(procedurePhases)
      .where(
        and(
          eq(procedurePhases.id, phaseId),
          eq(procedurePhases.procedureVersionId, versionId),
        ),
      )
      .returning({ id: procedurePhases.id });
    if (!deleted) throw new Error("Phase introuvable.");
    await writeAuditTx(tx, {
      organizationId: actor.organizationId,
      actorId: actor.userId,
      action: "delete",
      entityType: "procedure_phase",
      entityId: phaseId,
      before: { versionId },
    });
  });

  revalidateVersion(version.procedureId, versionId);
  redirect(version.path);
}

/* -------------------------------------------------------------------------- */
/* Risques                                                                    */
/* -------------------------------------------------------------------------- */

export async function addProcedureRiskAction(formData: FormData): Promise<void> {
  const actor = await requireActor();
  const versionId = String(formData.get("versionId") ?? "");
  const version = await loadEditableVersion(actor, versionId);
  const parsed = procedureRiskFormSchema.safeParse(formObject(formData));
  if (!parsed.success) fail(version.path, firstError(parsed.error));

  try {
    await assertPhaseBelongsToVersion(parsed.data.phaseId, versionId);
    await assertEquipmentInOrganization(parsed.data.equipmentId, actor.organizationId);
  } catch (error) {
    fail(version.path, error instanceof Error ? error.message : "Référence invalide.");
  }

  const position = parsed.data.position ?? (await nextPosition(procedureRisks, versionId));
  await db.transaction(async (tx) => {
    const [created] = await tx
      .insert(procedureRisks)
      .values({
        procedureVersionId: versionId,
        phaseId: parsed.data.phaseId,
        equipmentId: parsed.data.equipmentId,
        position,
        hazard: parsed.data.hazard,
        cause: parsed.data.cause,
        consequence: parsed.data.consequence,
        severity: parsed.data.severity,
        probability: parsed.data.probability,
        prevention: parsed.data.prevention,
        compensatingMeasure: parsed.data.compensatingMeasure,
        residualRisk: parsed.data.residualRisk,
        sourceDocument: parsed.data.sourceDocument,
      })
      .returning({ id: procedureRisks.id });
    await writeAuditTx(tx, {
      organizationId: actor.organizationId,
      actorId: actor.userId,
      action: "create",
      entityType: "procedure_risk",
      entityId: created.id,
      after: { versionId, ...parsed.data, position },
    });
  });

  revalidateVersion(version.procedureId, versionId);
  redirect(version.path);
}

export async function updateProcedureRiskAction(formData: FormData): Promise<void> {
  const actor = await requireActor();
  const versionId = String(formData.get("versionId") ?? "");
  const riskId = String(formData.get("riskId") ?? "");
  const version = await loadEditableVersion(actor, versionId);
  const parsed = procedureRiskFormSchema.safeParse(formObject(formData));
  if (!parsed.success) fail(version.path, firstError(parsed.error));

  try {
    await assertPhaseBelongsToVersion(parsed.data.phaseId, versionId);
    await assertEquipmentInOrganization(parsed.data.equipmentId, actor.organizationId);
  } catch (error) {
    fail(version.path, error instanceof Error ? error.message : "Référence invalide.");
  }

  await db.transaction(async (tx) => {
    const [updated] = await tx
      .update(procedureRisks)
      .set({
        phaseId: parsed.data.phaseId,
        equipmentId: parsed.data.equipmentId,
        hazard: parsed.data.hazard,
        cause: parsed.data.cause,
        consequence: parsed.data.consequence,
        severity: parsed.data.severity,
        probability: parsed.data.probability,
        prevention: parsed.data.prevention,
        compensatingMeasure: parsed.data.compensatingMeasure,
        residualRisk: parsed.data.residualRisk,
        sourceDocument: parsed.data.sourceDocument,
      })
      .where(
        and(
          eq(procedureRisks.id, riskId),
          eq(procedureRisks.procedureVersionId, versionId),
        ),
      )
      .returning({ id: procedureRisks.id });
    if (!updated) throw new Error("Risque introuvable.");
    await writeAuditTx(tx, {
      organizationId: actor.organizationId,
      actorId: actor.userId,
      action: "update",
      entityType: "procedure_risk",
      entityId: riskId,
      after: { ...parsed.data },
    });
  });

  revalidateVersion(version.procedureId, versionId);
  redirect(version.path);
}

export async function deleteProcedureRiskAction(formData: FormData): Promise<void> {
  const actor = await requireActor();
  const versionId = String(formData.get("versionId") ?? "");
  const riskId = String(formData.get("riskId") ?? "");
  const version = await loadEditableVersion(actor, versionId);

  await db.transaction(async (tx) => {
    const [deleted] = await tx
      .delete(procedureRisks)
      .where(
        and(
          eq(procedureRisks.id, riskId),
          eq(procedureRisks.procedureVersionId, versionId),
        ),
      )
      .returning({ id: procedureRisks.id });
    if (!deleted) throw new Error("Risque introuvable.");
    await writeAuditTx(tx, {
      organizationId: actor.organizationId,
      actorId: actor.userId,
      action: "delete",
      entityType: "procedure_risk",
      entityId: riskId,
      before: { versionId },
    });
  });

  revalidateVersion(version.procedureId, versionId);
  redirect(version.path);
}

/* -------------------------------------------------------------------------- */
/* Mesures de sécurité                                                        */
/* -------------------------------------------------------------------------- */

export async function addProcedureSafetyMeasureAction(formData: FormData): Promise<void> {
  const actor = await requireActor();
  const versionId = String(formData.get("versionId") ?? "");
  const version = await loadEditableVersion(actor, versionId);
  const parsed = procedureSafetyMeasureFormSchema.safeParse(formObject(formData));
  if (!parsed.success) fail(version.path, firstError(parsed.error));

  try {
    await assertPhaseBelongsToVersion(parsed.data.phaseId, versionId);
  } catch (error) {
    fail(version.path, error instanceof Error ? error.message : "Phase invalide.");
  }

  const position = parsed.data.position ?? (await nextPosition(procedureSafetyMeasures, versionId));
  await db.transaction(async (tx) => {
    const [created] = await tx
      .insert(procedureSafetyMeasures)
      .values({
        procedureVersionId: versionId,
        phaseId: parsed.data.phaseId,
        linkedRiskId: parsed.data.linkedRiskId,
        position,
        measureType: parsed.data.measureType,
        description: parsed.data.description,
        requiresAuthorization: parsed.data.requiresAuthorization,
        verification: parsed.data.verification,
        restoration: parsed.data.restoration,
      })
      .returning({ id: procedureSafetyMeasures.id });
    await writeAuditTx(tx, {
      organizationId: actor.organizationId,
      actorId: actor.userId,
      action: "create",
      entityType: "procedure_safety_measure",
      entityId: created.id,
      after: { versionId, ...parsed.data, position },
    });
  });

  revalidateVersion(version.procedureId, versionId);
  redirect(version.path);
}

export async function updateProcedureSafetyMeasureAction(formData: FormData): Promise<void> {
  const actor = await requireActor();
  const versionId = String(formData.get("versionId") ?? "");
  const measureId = String(formData.get("measureId") ?? "");
  const version = await loadEditableVersion(actor, versionId);
  const parsed = procedureSafetyMeasureFormSchema.safeParse(formObject(formData));
  if (!parsed.success) fail(version.path, firstError(parsed.error));

  try {
    await assertPhaseBelongsToVersion(parsed.data.phaseId, versionId);
  } catch (error) {
    fail(version.path, error instanceof Error ? error.message : "Phase invalide.");
  }

  await db.transaction(async (tx) => {
    const [updated] = await tx
      .update(procedureSafetyMeasures)
      .set({
        phaseId: parsed.data.phaseId,
        linkedRiskId: parsed.data.linkedRiskId,
        measureType: parsed.data.measureType,
        description: parsed.data.description,
        requiresAuthorization: parsed.data.requiresAuthorization,
        verification: parsed.data.verification,
        restoration: parsed.data.restoration,
      })
      .where(
        and(
          eq(procedureSafetyMeasures.id, measureId),
          eq(procedureSafetyMeasures.procedureVersionId, versionId),
        ),
      )
      .returning({ id: procedureSafetyMeasures.id });
    if (!updated) throw new Error("Mesure de sécurité introuvable.");
    await writeAuditTx(tx, {
      organizationId: actor.organizationId,
      actorId: actor.userId,
      action: "update",
      entityType: "procedure_safety_measure",
      entityId: measureId,
      after: { ...parsed.data },
    });
  });

  revalidateVersion(version.procedureId, versionId);
  redirect(version.path);
}

export async function deleteProcedureSafetyMeasureAction(formData: FormData): Promise<void> {
  const actor = await requireActor();
  const versionId = String(formData.get("versionId") ?? "");
  const measureId = String(formData.get("measureId") ?? "");
  const version = await loadEditableVersion(actor, versionId);

  await db.transaction(async (tx) => {
    const [deleted] = await tx
      .delete(procedureSafetyMeasures)
      .where(
        and(
          eq(procedureSafetyMeasures.id, measureId),
          eq(procedureSafetyMeasures.procedureVersionId, versionId),
        ),
      )
      .returning({ id: procedureSafetyMeasures.id });
    if (!deleted) throw new Error("Mesure de sécurité introuvable.");
    await writeAuditTx(tx, {
      organizationId: actor.organizationId,
      actorId: actor.userId,
      action: "delete",
      entityType: "procedure_safety_measure",
      entityId: measureId,
      before: { versionId },
    });
  });

  revalidateVersion(version.procedureId, versionId);
  redirect(version.path);
}

/* -------------------------------------------------------------------------- */
/* Ressources                                                                 */
/* -------------------------------------------------------------------------- */

export async function addProcedureResourceAction(formData: FormData): Promise<void> {
  const actor = await requireActor();
  const versionId = String(formData.get("versionId") ?? "");
  const version = await loadEditableVersion(actor, versionId);
  const parsed = procedureResourceFormSchema.safeParse(formObject(formData));
  if (!parsed.success) fail(version.path, firstError(parsed.error));

  await db.transaction(async (tx) => {
    const [created] = await tx
      .insert(procedureResources)
      .values({
        procedureVersionId: versionId,
        resourceType: parsed.data.resourceType,
        label: parsed.data.label,
        reference: parsed.data.reference,
        mandatory: parsed.data.mandatory,
        notes: parsed.data.notes,
      })
      .returning({ id: procedureResources.id });
    await writeAuditTx(tx, {
      organizationId: actor.organizationId,
      actorId: actor.userId,
      action: "create",
      entityType: "procedure_resource",
      entityId: created.id,
      after: { versionId, ...parsed.data },
    });
  });

  revalidateVersion(version.procedureId, versionId);
  redirect(version.path);
}

export async function updateProcedureResourceAction(formData: FormData): Promise<void> {
  const actor = await requireActor();
  const versionId = String(formData.get("versionId") ?? "");
  const resourceId = String(formData.get("resourceId") ?? "");
  const version = await loadEditableVersion(actor, versionId);
  const parsed = procedureResourceFormSchema.safeParse(formObject(formData));
  if (!parsed.success) fail(version.path, firstError(parsed.error));

  await db.transaction(async (tx) => {
    const [updated] = await tx
      .update(procedureResources)
      .set({
        resourceType: parsed.data.resourceType,
        label: parsed.data.label,
        reference: parsed.data.reference,
        mandatory: parsed.data.mandatory,
        notes: parsed.data.notes,
      })
      .where(
        and(
          eq(procedureResources.id, resourceId),
          eq(procedureResources.procedureVersionId, versionId),
        ),
      )
      .returning({ id: procedureResources.id });
    if (!updated) throw new Error("Ressource introuvable.");
    await writeAuditTx(tx, {
      organizationId: actor.organizationId,
      actorId: actor.userId,
      action: "update",
      entityType: "procedure_resource",
      entityId: resourceId,
      after: { ...parsed.data },
    });
  });

  revalidateVersion(version.procedureId, versionId);
  redirect(version.path);
}

export async function deleteProcedureResourceAction(formData: FormData): Promise<void> {
  const actor = await requireActor();
  const versionId = String(formData.get("versionId") ?? "");
  const resourceId = String(formData.get("resourceId") ?? "");
  const version = await loadEditableVersion(actor, versionId);

  await db.transaction(async (tx) => {
    const [deleted] = await tx
      .delete(procedureResources)
      .where(
        and(
          eq(procedureResources.id, resourceId),
          eq(procedureResources.procedureVersionId, versionId),
        ),
      )
      .returning({ id: procedureResources.id });
    if (!deleted) throw new Error("Ressource introuvable.");
    await writeAuditTx(tx, {
      organizationId: actor.organizationId,
      actorId: actor.userId,
      action: "delete",
      entityType: "procedure_resource",
      entityId: resourceId,
      before: { versionId },
    });
  });

  revalidateVersion(version.procedureId, versionId);
  redirect(version.path);
}

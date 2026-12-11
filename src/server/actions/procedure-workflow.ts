"use server";

import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/db";
import { procedureVersions, procedures } from "@/db/schema";
import {
  formObject,
  procedureReviewDecisionSchema,
  procedureSuspensionSchema,
} from "@/lib/validation";
import { requireActor } from "@/server/auth/actor";
import {
  archiveProcedureVersion,
  decideQseReview,
  decideTechnicalReview,
  liftProcedureSuspension,
  ProcedureWorkflowError,
  publishProcedureVersion,
  submitProcedureForTechnicalReview,
  suspendProcedureVersion,
} from "@/server/services/procedure-workflow";

function fail(path: string, message: string): never {
  const separator = path.includes("?") ? "&" : "?";
  redirect(`${path}${separator}error=${encodeURIComponent(message)}`);
}

async function loadVersionContext(
  actor: Awaited<ReturnType<typeof requireActor>>,
  versionId: string,
) {
  const rows = await db
    .select({
      id: procedureVersions.id,
      procedureId: procedures.id,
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
  return {
    ...version,
    path: `/procedures/${version.procedureId}/versions/${version.id}`,
  };
}

function revalidateVersion(procedureId: string, versionId: string) {
  revalidatePath("/procedures");
  revalidatePath(`/procedures/${procedureId}`);
  revalidatePath(`/procedures/${procedureId}/versions/${versionId}`);
}

async function executeWorkflow(
  context: { procedureId: string; id: string; path: string },
  action: () => Promise<void>,
): Promise<never> {
  try {
    await action();
  } catch (error) {
    if (error instanceof ProcedureWorkflowError) fail(context.path, error.message);
    throw error;
  }
  revalidateVersion(context.procedureId, context.id);
  redirect(context.path);
}

export async function submitProcedureAction(formData: FormData): Promise<void> {
  const actor = await requireActor();
  const versionId = String(formData.get("versionId") ?? "");
  const context = await loadVersionContext(actor, versionId);
  return executeWorkflow(context, () => submitProcedureForTechnicalReview(actor, versionId));
}

export async function decideTechnicalReviewAction(formData: FormData): Promise<void> {
  const actor = await requireActor();
  const versionId = String(formData.get("versionId") ?? "");
  const context = await loadVersionContext(actor, versionId);
  const parsed = procedureReviewDecisionSchema.safeParse(formObject(formData));
  if (!parsed.success) {
    fail(context.path, parsed.error.issues[0]?.message ?? "Décision invalide.");
  }
  return executeWorkflow(context, () =>
    decideTechnicalReview(actor, versionId, parsed.data.decision, parsed.data.comment),
  );
}

export async function decideQseReviewAction(formData: FormData): Promise<void> {
  const actor = await requireActor();
  const versionId = String(formData.get("versionId") ?? "");
  const context = await loadVersionContext(actor, versionId);
  const parsed = procedureReviewDecisionSchema.safeParse(formObject(formData));
  if (!parsed.success) {
    fail(context.path, parsed.error.issues[0]?.message ?? "Décision invalide.");
  }
  return executeWorkflow(context, () =>
    decideQseReview(actor, versionId, parsed.data.decision, parsed.data.comment),
  );
}

export async function publishProcedureAction(formData: FormData): Promise<void> {
  const actor = await requireActor();
  const versionId = String(formData.get("versionId") ?? "");
  const context = await loadVersionContext(actor, versionId);
  return executeWorkflow(context, () => publishProcedureVersion(actor, versionId));
}

export async function suspendProcedureAction(formData: FormData): Promise<void> {
  const actor = await requireActor();
  const versionId = String(formData.get("versionId") ?? "");
  const context = await loadVersionContext(actor, versionId);
  const parsed = procedureSuspensionSchema.safeParse(formObject(formData));
  if (!parsed.success) {
    fail(context.path, parsed.error.issues[0]?.message ?? "Motif invalide.");
  }
  return executeWorkflow(context, () =>
    suspendProcedureVersion(actor, versionId, parsed.data.reason),
  );
}

export async function liftSuspensionAction(formData: FormData): Promise<void> {
  const actor = await requireActor();
  const versionId = String(formData.get("versionId") ?? "");
  const context = await loadVersionContext(actor, versionId);
  return executeWorkflow(context, () => liftProcedureSuspension(actor, versionId));
}

export async function archiveProcedureAction(formData: FormData): Promise<void> {
  const actor = await requireActor();
  const versionId = String(formData.get("versionId") ?? "");
  const context = await loadVersionContext(actor, versionId);
  return executeWorkflow(context, () => archiveProcedureVersion(actor, versionId));
}

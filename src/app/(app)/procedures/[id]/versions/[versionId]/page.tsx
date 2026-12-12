import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ArrowLeft,
  FileText,
  ListChecks,
  Plus,
  Trash2,
} from "lucide-react";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  DefinitionItem,
  EmptyState,
  InlineNotice,
  LinkButton,
  PageHeader,
  StatusBadge,
} from "@/components/ui";
import { FormError, SuccessNotice } from "@/components/form-fields";
import { StepRulesFields } from "@/components/step-rules-fields";
import { ProcedureModeSections } from "@/components/procedure-modes-sections";
import { ProcedureModeEditor } from "@/components/procedure-mode-editor";
import { ProcedureWorkflowActions } from "@/components/procedure-workflow-actions";
import {
  PROCEDURE_PHASE_LABELS,
  PROCEDURE_STEP_KIND_LABELS,
  formatDate,
  formatDateTime,
  labelFor,
} from "@/lib/labels";
import {
  addProcedureStepAction,
  deleteProcedureStepAction,
  updateProcedureStepAction,
  updateProcedureVersionAction,
  uploadProcedureDocumentAction,
} from "@/server/actions/procedures";
import { requireActor, requirePermission } from "@/server/auth/actor";
import { PERMISSIONS } from "@/lib/permissions";
import { getProcedureVersionDetail } from "@/server/services/procedures";import {
  canAuthorProcedure,
  canPublishProcedure,
  canReviewQse,
  canReviewTechnical,
  canSuspendProcedure,
} from "@/lib/procedure-workflow";

export const metadata: Metadata = { title: "Version de procédure" };

export const dynamic = "force-dynamic";

const controlTypes = [
  { value: "visual", label: "Visuel" },
  { value: "measurement", label: "Mesure" },
  { value: "functional", label: "Essai fonctionnel" },
  { value: "documentary", label: "Documentaire" },
];

export default async function ProcedureVersionPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string; versionId: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const actor = await requireActor();
  requirePermission(actor, PERMISSIONS.PROCEDURE_READ);
  const { id, versionId } = await params;
  const detail = await getProcedureVersionDetail(actor, id, versionId);
  if (!detail) notFound();
  const query = await searchParams;
  const error = Array.isArray(query.error) ? query.error[0] : query.error;
  const uploaded = query.upload === "ok";
  const canManage = canAuthorProcedure(actor);
  const canTechnical = canReviewTechnical(actor);
  const canQse = canReviewQse(actor);
  const canPublish = canPublishProcedure(actor);
  const canSuspend = canSuspendProcedure(actor);
  const editable = ["draft", "to_correct"].includes(detail.version.status);
  const showEditor = editable && canManage;
  const workflowReviews = detail.reviews.map((review) => ({
    level: review.level,
    reviewCycle: review.reviewCycle,
    reviewerId: review.reviewerId,
    decision: review.decision,
  }));

  return (
    <>
      <div className="mb-4">
        <Link
          href={`/procedures/${id}`}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-muted hover:text-navy-950"
        >
          <ArrowLeft className="size-3.5" aria-hidden="true" />
          Retour à la procédure
        </Link>
      </div>

      <PageHeader
        eyebrow={`${detail.version.procedureReference} · v${detail.version.versionNumber}`}
        title={detail.version.procedureTitle}
        description={`Version ${detail.version.versionNumber} · ${detail.version.categoryName ?? "Famille non spécifique"}`}
        actions={<StatusBadge kind="procedure" value={detail.version.status} />}
      />

      <FormError message={error} />
      <SuccessNotice message={uploaded ? "Document de procédure enregistré." : null} />

      <div className="mb-4">
        <ProcedureWorkflowActions
          versionId={detail.version.id}
          status={detail.version.status}
          reviewCycle={detail.version.reviewCycle}
          actorId={actor.userId}
          authorId={detail.version.authorId}
          reviews={workflowReviews}
          canAuthor={canManage}
          canTechnical={canTechnical}
          canQse={canQse}
          canPublish={canPublish}
          canSuspend={canSuspend}
        />
      </div>

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1.5fr)_minmax(320px,1fr)]">
        <div className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle description="Métadonnées et cycle de vie de la version.">
                Informations de version
              </CardTitle>
            </CardHeader>
            <CardContent>
              <dl className="grid gap-4 sm:grid-cols-2">
                <DefinitionItem label="Statut">{detail.version.status}</DefinitionItem>
                <DefinitionItem label="Date d'application">{formatDate(detail.version.applicationDate)}</DefinitionItem>
                <DefinitionItem label="Auteur">{detail.version.authorName ?? "—"}</DefinitionItem>
                <DefinitionItem label="Validateur">{detail.version.validatorName ?? "—"}</DefinitionItem>
                <DefinitionItem label="Publiée le">{formatDateTime(detail.version.publishedAt)}</DefinitionItem>
                <DefinitionItem label="Archivée le">{formatDateTime(detail.version.archivedAt)}</DefinitionItem>
              </dl>

              {canManage && editable ? (
                <form action={updateProcedureVersionAction} className="mt-5 border-t border-line pt-4">
                  <input type="hidden" name="versionId" value={detail.version.id} />
                  <div className="grid gap-3 sm:grid-cols-[1fr_180px]">
                    <div>
                      <label htmlFor="summary" className="mb-1.5 block text-xs font-semibold text-navy-900">
                        Résumé / objet de la version
                      </label>
                      <textarea
                        id="summary"
                        name="summary"
                        rows={3}
                        defaultValue={detail.version.summary ?? ""}
                        className="w-full rounded-lg border border-line bg-white px-3 py-2 text-sm"
                        placeholder="Exemple fictif – validation métier requise"
                      />
                    </div>
                    <div>
                      <label htmlFor="applicationDate" className="mb-1.5 block text-xs font-semibold text-navy-900">
                        Date d&apos;application
                      </label>
                      <input
                        id="applicationDate"
                        name="applicationDate"
                        type="date"
                        defaultValue={detail.version.applicationDate ?? ""}
                        className="h-10 w-full rounded-lg border border-line bg-white px-3 text-sm"
                      />
                    </div>
                  </div>
                  <Button type="submit" size="sm" className="mt-3">
                    Enregistrer les métadonnées
                  </Button>
                </form>
              ) : (
                <p className="mt-4 border-t border-line pt-4 text-xs text-muted">
                  {detail.version.summary ?? "Aucun résumé renseigné."}
                </p>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle description="Contrôles, critères et exigences de preuve.">
                Étapes de contrôle
              </CardTitle>
              <Badge tone="neutral">{detail.steps.length}</Badge>
            </CardHeader>
            <CardContent className="pt-3">
              {detail.steps.length === 0 ? (
                <EmptyState
                  title="Aucune étape"
                  description="Ajoutez les points de contrôle qui composeront la checklist."
                  icon={<ListChecks className="size-5" />}
                />
              ) : (
                <ol className="space-y-3">
                  {detail.steps.map((step) => (
                    <li key={step.id} className="rounded-lg border border-line p-3">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-navy-950">
                            {step.position}. {step.title}
                          </p>
                          {step.description ? <p className="mt-1 text-xs leading-5 text-muted">{step.description}</p> : null}
                          {step.criteria ? (
                            <p className="mt-1 text-xs leading-5 text-navy-700">
                              <span className="font-semibold">Critère :</span> {step.criteria}
                            </p>
                          ) : null}
                        </div>
                        <div className="flex shrink-0 flex-wrap gap-1">
                          <Badge tone="info">{controlTypes.find((type) => type.value === step.controlType)?.label ?? step.controlType}</Badge>
                          {step.phaseId ? (
                            <Badge tone="info">
                              {labelFor(
                                PROCEDURE_PHASE_LABELS,
                                detail.phases.find((phase) => phase.id === step.phaseId)?.phase ?? "",
                              )}
                            </Badge>
                          ) : (
                            <Badge tone="warning">Phase non spécifiée</Badge>
                          )}
                          {step.stepKind !== "control" ? (
                            <Badge tone="neutral">
                              {labelFor(PROCEDURE_STEP_KIND_LABELS, step.stepKind)}
                            </Badge>
                          ) : null}
                          {step.isHoldPoint ? <Badge tone="warning">Point d&apos;arrêt</Badge> : null}
                          {step.isMandatory ? <Badge tone="warning">Obligatoire</Badge> : null}
                          {step.requiresMeasurement ? <Badge tone="purple">Mesure {step.measurementUnit ?? ""}</Badge> : null}
                          {step.requiresPhoto ? <Badge tone="neutral">Photo</Badge> : null}
                          {step.requiresSignature ? <Badge tone="neutral">Signature</Badge> : null}
                          {step.conditionLabel ? <Badge tone="purple">{step.conditionLabel}</Badge> : null}
                        </div>
                      </div>

                      {canManage && editable ? (
                        <details className="mt-3 rounded-lg border border-line bg-navy-50/40 p-3">
                          <summary className="cursor-pointer text-xs font-bold text-navy-900">Modifier l&apos;étape</summary>
                          <form action={updateProcedureStepAction} className="mt-3 space-y-2">
                            <input type="hidden" name="versionId" value={detail.version.id} />
                            <input type="hidden" name="stepId" value={step.id} />
                            <input name="title" required defaultValue={step.title} className="h-10 w-full rounded-lg border border-line bg-white px-3 text-sm" placeholder="Titre *" />
                            <input name="description" defaultValue={step.description ?? ""} className="h-10 w-full rounded-lg border border-line bg-white px-3 text-sm" placeholder="Description" />
                            <input name="criteria" defaultValue={step.criteria ?? ""} className="h-10 w-full rounded-lg border border-line bg-white px-3 text-sm" placeholder="Critère de contrôle" />
                            <div className="grid grid-cols-2 gap-2">
                              <select name="phaseId" defaultValue={step.phaseId ?? ""} className="h-10 rounded-lg border border-line bg-white px-3 text-sm">
                                <option value="">Phase non spécifiée</option>
                                {detail.phases.map((phase) => (
                                  <option key={phase.id} value={phase.id}>
                                    {labelFor(PROCEDURE_PHASE_LABELS, phase.phase)} — {phase.title}
                                  </option>
                                ))}
                              </select>
                              <select name="stepKind" defaultValue={step.stepKind} className="h-10 rounded-lg border border-line bg-white px-3 text-sm">
                                {Object.entries(PROCEDURE_STEP_KIND_LABELS).map(([value, label]) => (
                                  <option key={value} value={value}>{label}</option>
                                ))}
                              </select>
                            </div>
                            <div className="flex flex-wrap gap-3 text-xs text-navy-800">
                              <label className="inline-flex items-center gap-1.5"><input type="checkbox" name="isHoldPoint" defaultChecked={step.isHoldPoint} /> Point d&apos;arrêt</label>
                            </div>
                            <div className="grid grid-cols-2 gap-2">
                              <select name="controlType" defaultValue={step.controlType} className="h-10 rounded-lg border border-line bg-white px-3 text-sm">
                                {controlTypes.map((type) => <option key={type.value} value={type.value}>{type.label}</option>)}
                              </select>
                              <input name="measurementUnit" defaultValue={step.measurementUnit ?? ""} className="h-10 rounded-lg border border-line bg-white px-3 text-sm" placeholder="Unité de mesure" />
                            </div>
                            <div className="flex flex-wrap gap-3 text-xs text-navy-800">
                              <label className="inline-flex items-center gap-1.5"><input type="checkbox" name="isMandatory" defaultChecked={step.isMandatory} /> Obligatoire</label>
                              <label className="inline-flex items-center gap-1.5"><input type="checkbox" name="requiresMeasurement" defaultChecked={step.requiresMeasurement} /> Mesure</label>
                              <label className="inline-flex items-center gap-1.5"><input type="checkbox" name="requiresPhoto" defaultChecked={step.requiresPhoto} /> Photo</label>
                              <label className="inline-flex items-center gap-1.5"><input type="checkbox" name="requiresSignature" defaultChecked={step.requiresSignature} /> Signature</label>
                            </div>
                            <StepRulesFields
                              conditionRule={step.conditionRule}
                              conditionLabel={step.conditionLabel}
                              commentTemplates={step.commentTemplates}
                            />
                            <div className="flex flex-wrap gap-2">
                              <Button type="submit" size="sm">Enregistrer l&apos;étape</Button>
                            </div>
                          </form>
                          <form action={deleteProcedureStepAction} className="mt-2">
                            <input type="hidden" name="versionId" value={detail.version.id} />
                            <input type="hidden" name="stepId" value={step.id} />
                            <button type="submit" className="inline-flex items-center gap-1.5 text-xs font-semibold text-danger-600 hover:underline">
                              <Trash2 className="size-3.5" aria-hidden="true" />
                              Supprimer l&apos;étape
                            </button>
                          </form>
                        </details>
                      ) : null}
                    </li>
                  ))}
                </ol>
              )}

              {canManage && editable ? (
                <details className="mt-4 rounded-lg border border-line bg-navy-50/40 p-3">
                  <summary className="flex cursor-pointer items-center gap-1.5 text-xs font-bold text-navy-900">
                    <Plus className="size-3.5" aria-hidden="true" />
                    Ajouter une étape
                  </summary>
                  <form action={addProcedureStepAction} className="mt-3 space-y-2">
                    <input type="hidden" name="versionId" value={detail.version.id} />
                    <input name="title" required placeholder="Titre de l'étape *" className="h-10 w-full rounded-lg border border-line bg-white px-3 text-sm" />
                    <input name="description" defaultValue="" placeholder="Description / mode opératoire" className="h-10 w-full rounded-lg border border-line bg-white px-3 text-sm" />
                    <input name="criteria" defaultValue="" placeholder="Critère de contrôle attendu" className="h-10 w-full rounded-lg border border-line bg-white px-3 text-sm" />
                    <div className="grid grid-cols-2 gap-2">
                      <select name="phaseId" defaultValue="" className="h-10 rounded-lg border border-line bg-white px-3 text-sm">
                        <option value="">Phase non spécifiée</option>
                        {detail.phases.map((phase) => (
                          <option key={phase.id} value={phase.id}>
                            {labelFor(PROCEDURE_PHASE_LABELS, phase.phase)} — {phase.title}
                          </option>
                        ))}
                      </select>
                      <select name="stepKind" defaultValue="control" className="h-10 rounded-lg border border-line bg-white px-3 text-sm">
                        {Object.entries(PROCEDURE_STEP_KIND_LABELS).map(([value, label]) => (
                          <option key={value} value={value}>{label}</option>
                        ))}
                      </select>
                    </div>
                    <div className="flex flex-wrap gap-3 text-xs text-navy-800">
                      <label className="inline-flex items-center gap-1.5"><input type="checkbox" name="isHoldPoint" /> Point d&apos;arrêt</label>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <select name="controlType" defaultValue="visual" className="h-10 rounded-lg border border-line bg-white px-3 text-sm">
                        {controlTypes.map((type) => <option key={type.value} value={type.value}>{type.label}</option>)}
                      </select>
                      <input name="measurementUnit" defaultValue="" placeholder="Unité de mesure" className="h-10 rounded-lg border border-line bg-white px-3 text-sm" />
                    </div>
                    <div className="flex flex-wrap gap-3 text-xs text-navy-800">
                      <label className="inline-flex items-center gap-1.5"><input type="checkbox" name="isMandatory" defaultChecked /> Obligatoire</label>
                      <label className="inline-flex items-center gap-1.5"><input type="checkbox" name="requiresMeasurement" /> Mesure</label>
                      <label className="inline-flex items-center gap-1.5"><input type="checkbox" name="requiresPhoto" /> Photo</label>
                      <label className="inline-flex items-center gap-1.5"><input type="checkbox" name="requiresSignature" /> Signature</label>
                    </div>
                    <StepRulesFields />
                    <Button type="submit" size="sm">Ajouter l&apos;étape</Button>
                  </form>
                </details>
              ) : null}
            </CardContent>
          </Card>
        </div>

        <div className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle description="Documents associés à cette version.">Documents</CardTitle>
              <Badge tone="neutral">{detail.documents.length}</Badge>
            </CardHeader>
            <CardContent className="pt-3">
              {detail.documents.length === 0 ? (
                <EmptyState title="Aucun document" icon={<FileText className="size-5" />} />
              ) : (
                <ul className="divide-y divide-line">
                  {detail.documents.map((document) => (
                    <li key={document.id} className="py-3 first:pt-0 last:pb-0">
                      <p className="text-sm font-semibold text-navy-950">{document.title}</p>
                      <p className="mt-0.5 text-xs text-muted">{document.fileName} · {formatDate(document.createdAt)}</p>
                      <a href={`/api/documents/${document.attachmentId}`} className="mt-1 inline-flex text-xs font-bold text-brand-700 hover:underline">
                        Télécharger
                      </a>
                    </li>
                  ))}
                </ul>
              )}
              {canManage && editable ? (
                <details className="mt-4 rounded-lg border border-line bg-navy-50/40 p-3">
                  <summary className="cursor-pointer text-xs font-bold text-navy-900">Ajouter un document</summary>
                  <form action={uploadProcedureDocumentAction} className="mt-3 space-y-2">
                    <input type="hidden" name="versionId" value={detail.version.id} />
                    <input name="title" required placeholder="Titre *" className="h-10 w-full rounded-lg border border-line bg-white px-3 text-sm" />
                    <select name="documentType" required className="h-10 w-full rounded-lg border border-line bg-white px-3 text-sm">
                      <option value="procedure">Procédure</option>
                      <option value="fiche_technique">Fiche technique</option>
                      <option value="plan">Plan</option>
                      <option value="autre">Autre</option>
                    </select>
                    <input name="file" type="file" required accept=".pdf,.jpg,.jpeg,.png,.webp,.txt" className="block w-full rounded-lg border border-line bg-white px-3 py-2 text-xs text-muted" />
                    <Button type="submit" size="sm">Téléverser</Button>
                  </form>
                </details>
              ) : null}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle description="Rappel de gouvernance.">Versionnement</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 text-xs leading-5 text-muted">
              <InlineNotice tone="warning" title="Exemple fictif">
                Toute procédure doit être validée par un expert métier avant usage réel.
              </InlineNotice>
              <p>Workflow : brouillon → revue technique → revue QSE → validée → publiée → suspendue/reprise → archivée.</p>
              <p>Une version publiée ou archivée ne peut plus être modifiée. Créez une nouvelle version.</p>
              {canManage ? (
                <LinkButton href={`/procedures/${id}`} variant="secondary" size="sm">
                  Retour à la procédure
                </LinkButton>
              ) : null}
            </CardContent>
          </Card>
        </div>
      </div>

      <div className="mt-4">
        {showEditor ? (
          <ProcedureModeEditor detail={detail} />
        ) : (
          <ProcedureModeSections detail={detail} />
        )}
      </div>
    </>
  );
}

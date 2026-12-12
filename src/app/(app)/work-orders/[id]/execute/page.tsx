import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ArrowLeft,
  Camera,
  CheckCircle2,
  CircleDot,
  Play,
  Ruler,
  ShieldAlert,
  ShieldCheck,
} from "lucide-react";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  EmptyState,
  InlineNotice,
  LinkButton,
  PageHeader,
  ProgressBar,
  StatusBadge,
  type BadgeTone,
} from "@/components/ui";
import { FormError } from "@/components/form-fields";
import { ChecklistResponseForm } from "@/components/checklist-response-form";
import { ExecutionModeSummary } from "@/components/execution-mode-summary";
import { PERMISSIONS } from "@/lib/permissions";
import {
  CHECKLIST_RESULT_LABELS,
  MEASUREMENT_RESULT_LABELS,
  PROCEDURE_PHASE_LABELS,
  formatDate,
  formatDateTime,
  labelFor,
} from "@/lib/labels";
import { groupItemsByPhase } from "@/lib/procedure-phases";
import {
  addMeasurementAction,
  completeWorkOrderAction,
  signChecklistItemAction,
  startWorkOrderAction,
  uploadChecklistPhotoAction,
  uploadMeasurementAttachmentAction,
} from "@/server/actions/execution";
import { can, requireActor, requireAnyPermission } from "@/server/auth/actor";
import { getExecutionWorkspace } from "@/server/services/execution";
import { getAnomalySuggestion } from "@/server/services/quality";

export const metadata: Metadata = { title: "Exécution de l'intervention" };

export const dynamic = "force-dynamic";

const resultOptions = [
  { value: "conforme", label: "Conforme", tone: "success" as BadgeTone },
  { value: "non_conforme", label: "Non conforme", tone: "danger" as BadgeTone },
  { value: "non_applicable", label: "Non applicable", tone: "neutral" as BadgeTone },
  { value: "non_teste", label: "Non testé", tone: "warning" as BadgeTone },
];

const measurementTones: Record<string, BadgeTone> = {
  within_range: "success",
  outside_range: "danger",
  indeterminate: "warning",
  not_applicable: "neutral",
};

export default async function WorkOrderExecutionPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const actor = await requireActor();
  requireAnyPermission(actor, [PERMISSIONS.WORK_ORDER_EXECUTE, PERMISSIONS.WORK_ORDER_MANAGE]);
  const { id } = await params;
  const workspace = await getExecutionWorkspace(actor, id);
  if (!workspace) notFound();

  const query = await searchParams;
  const error = Array.isArray(query.error) ? query.error[0] : query.error;
  const canExecute =
    can(actor, PERMISSIONS.WORK_ORDER_EXECUTE) || can(actor, PERMISSIONS.WORK_ORDER_MANAGE);
  const canCreateAnomaly =
    can(actor, PERMISSIONS.ANOMALY_CREATE) || can(actor, PERMISSIONS.ANOMALY_MANAGE);
  const editable = workspace.workOrder.status === "in_progress" && canExecute;
  const blockingStopPoints = workspace.stopPoints.filter(
    (point) => point.blocking && point.status !== "released",
  );
  const anomalySuggestions = new Map<
    string,
    Awaited<ReturnType<typeof getAnomalySuggestion>>
  >();
  if (canCreateAnomaly) {
    for (const checklist of workspace.checklists) {
      if (checklist.equipmentId) {
        anomalySuggestions.set(
          checklist.id,
          await getAnomalySuggestion(actor, checklist.equipmentId),
        );
      }
    }
  }
  const allItems = workspace.checklists.flatMap((checklist) => checklist.items);
  const mandatoryMissing = allItems.filter(
    (item) => item.isMandatory && !item.response?.result,
  ).length;
  const totalItems = allItems.length;
  const answered = allItems.filter((item) => item.response?.result).length;

  return (
    <>
      <div className="mb-4">
        <Link
          href={`/work-orders/${workspace.workOrder.id}`}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-muted hover:text-navy-950"
        >
          <ArrowLeft className="size-3.5" aria-hidden="true" />
          Retour à la fiche intervention
        </Link>
      </div>

      <PageHeader
        eyebrow={workspace.workOrder.reference}
        title="Exécution terrain"
        description={`${workspace.workOrder.customerName} · ${workspace.workOrder.siteName} · ${formatDate(workspace.workOrder.scheduledDate)}`}
        actions={<StatusBadge kind="work-order" value={workspace.workOrder.status} />}
      />

      <FormError message={error} />

      {workspace.workOrder.status === "pending_validation" ? (
        <div className="mb-4">
          <InlineNotice tone="success" title="Intervention terminée, en attente de validation">
            Les contrôles et mesures sont enregistrés. La validation et la clôture seront disponibles
            au lot 5.
          </InlineNotice>
        </div>
      ) : null}

      {blockingStopPoints.length > 0 ? (
        <div className="mb-4">
          <InlineNotice tone="danger" title={`${blockingStopPoints.length} point(s) d'arrêt bloquant(s)`}>
            La clôture de l&apos;intervention restera bloquée jusqu&apos;à la levée de ces points.
          </InlineNotice>
        </div>
      ) : null}

      <div className="mb-4 grid gap-3 sm:grid-cols-3">
        <Card>
          <CardContent>
            <p className="text-xs font-semibold uppercase tracking-wide text-muted">Progression</p>
            <p className="mt-1 text-2xl font-bold text-navy-950">{answered}/{totalItems}</p>
            <ProgressBar value={totalItems > 0 ? answered / totalItems : 0} className="mt-2" />
          </CardContent>
        </Card>
        <Card>
          <CardContent>
            <p className="text-xs font-semibold uppercase tracking-wide text-muted">Contrôles obligatoires manquants</p>
            <p className={`mt-1 text-2xl font-bold ${mandatoryMissing > 0 ? "text-danger-600" : "text-success-700"}`}>
              {mandatoryMissing}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent>
            <p className="text-xs font-semibold uppercase tracking-wide text-muted">Checklists</p>
            <p className="mt-1 text-2xl font-bold text-navy-950">{workspace.checklists.length}</p>
          </CardContent>
        </Card>
      </div>

      {workspace.workOrder.status === "planned" || workspace.workOrder.status === "assigned" ? (
        <Card className="mb-4">
          <CardContent className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-sm font-semibold text-navy-950">Démarrer l&apos;intervention</p>
              <p className="mt-1 text-xs text-muted">
                L&apos;intervention passera en cours et les contrôles deviendront saisissables.
              </p>
            </div>
            {canExecute ? (
              <form action={startWorkOrderAction}>
                <input type="hidden" name="workOrderId" value={workspace.workOrder.id} />
                <Button type="submit">
                  <Play className="size-4" aria-hidden="true" />
                  Démarrer
                </Button>
              </form>
            ) : null}
          </CardContent>
        </Card>
      ) : null}

      {workspace.checklists.length === 0 ? (
        <Card>
          <EmptyState
            title="Aucune checklist"
            description="Générez les checklists depuis la fiche intervention à partir de la procédure publiée applicable."
            icon={<ShieldAlert className="size-5" />}
            action={
              <LinkButton href={`/work-orders/${workspace.workOrder.id}`} variant="secondary">
                Ouvrir la fiche intervention
              </LinkButton>
            }
          />
        </Card>
      ) : (
        <div className="space-y-4">
          {workspace.checklists.map((checklist) => {
            const anomalySuggestion = anomalySuggestions.get(checklist.id);
            return (
              <Card key={checklist.id}>
              <CardHeader>
                <div>
                  <CardTitle description={`${checklist.procedureReference} · v${checklist.versionNumber}`}>
                    {checklist.equipmentRef ?? "Checklist générale"}
                  </CardTitle>
                  <div className="mt-2 flex items-center gap-2">
                    <Badge tone={checklist.answered === checklist.total ? "success" : "info"}>
                      {checklist.answered}/{checklist.total}
                    </Badge>
                    <ProgressBar
                      value={checklist.total > 0 ? checklist.answered / checklist.total : 0}
                      className="w-32"
                      tone={checklist.answered === checklist.total ? "success" : "brand"}
                    />
                  </div>
                </div>
              </CardHeader>
              <CardContent className="space-y-3 pt-3">
                <ExecutionModeSummary mode={checklist.modeOperatoire} />
                {groupItemsByPhase(checklist.items).map((group) => (
                  <div key={group.key} className="space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-line bg-white px-3 py-2">
                      <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-navy-800">
                        {group.phaseKey
                          ? labelFor(PROCEDURE_PHASE_LABELS, group.phaseKey)
                          : "Contrôles historiques"}
                      </p>
                      <Badge tone="neutral">
                        {group.items.filter((groupItem) => groupItem.response?.result).length}/
                        {group.items.length}
                      </Badge>
                    </div>
                    {group.items.map((item) => {
                  const snapshot = item.snapshot as {
                    description?: string;
                    criteria?: string;
                    controlType?: string;
                  };
                  return (
                    <div key={item.id} id={`item-${item.id}`} className="rounded-xl border border-line p-3 sm:p-4">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-navy-950">
                            {item.position}. {item.label}
                          </p>
                          {snapshot.description ? (
                            <p className="mt-1 text-xs leading-5 text-muted">{snapshot.description}</p>
                          ) : null}
                          {snapshot.criteria ? (
                            <p className="mt-1 text-xs leading-5 text-navy-700">
                              <span className="font-semibold">Critère :</span> {snapshot.criteria}
                            </p>
                          ) : null}
                        </div>
                        <div className="flex shrink-0 flex-wrap gap-1">
                          {item.isMandatory ? <Badge tone="warning">Obligatoire</Badge> : <Badge tone="neutral">Facultatif</Badge>}
                          {item.requiresMeasurement ? <Badge tone="purple"><Ruler className="size-3" /> Mesure</Badge> : null}
                          {item.requiresPhoto ? <Badge tone="info"><Camera className="size-3" /> Photo</Badge> : null}
                          {item.requiresSignature ? <Badge tone="warning">Signature requise</Badge> : null}
                        </div>
                      </div>

                      {item.response?.result ? (
                        <div className="mt-3 flex flex-wrap items-center gap-2 rounded-lg bg-navy-50/60 px-3 py-2 text-xs text-muted">
                          <Badge tone={resultOptions.find((option) => option.value === item.response?.result)?.tone ?? "neutral"}>
                            {CHECKLIST_RESULT_LABELS[item.response.result] ?? item.response.result}
                          </Badge>
                          <span>
                            {item.response.responderName ?? "Technicien"} · {formatDateTime(item.response.respondedAt)}
                          </span>
                          {item.response.justification ? <span>Justification : {item.response.justification}</span> : null}
                          {item.response.comment ? <span>Commentaire : {item.response.comment}</span> : null}
                        </div>
                      ) : null}

                      {item.response?.result === "non_conforme" && canCreateAnomaly && checklist.equipmentId ? (
                        <div className="mt-2">
                          <Link
                            href={`/anomalies/new?workOrder=${workspace.workOrder.id}&equipment=${checklist.equipmentId}&response=${item.response.id}&title=${encodeURIComponent(`Non-conformité : ${item.label}`)}&severity=${anomalySuggestion?.severity ?? "medium"}&priority=${anomalySuggestion?.priority ?? "medium"}&description=${encodeURIComponent(`Contrôle non conforme « ${item.label} » sur l'équipement ${checklist.equipmentRef ?? ""}. ${item.response.comment ?? ""}`.trim())}`}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-danger-200 bg-danger-50 px-3 py-2 text-xs font-bold text-danger-700 hover:bg-danger-100"
                          >
                            <ShieldAlert className="size-3.5" aria-hidden="true" />
                            Déclarer une anomalie
                          </Link>
                        </div>
                      ) : null}

                      {editable && item.applicabilityStatus === "skipped" ? (
  <div className="mt-3 rounded-lg border border-warning-200 bg-warning-50 px-3 py-2 text-xs text-warning-900">
    <p className="font-semibold">Contrôle non applicable par règle</p>
    <p className="mt-1">{item.skipReason ?? item.conditionLabel ?? "Condition non satisfaite."}</p>
  </div>
) : null}

{editable && item.applicabilityStatus === "pending" ? (
  <div className="mt-3 rounded-lg border border-line bg-navy-50 px-3 py-2 text-xs text-muted">
    {item.skipReason ?? `En attente du contrôle ${item.conditionLabel ?? "précédent"}.`}
  </div>
) : null}

{editable && item.applicabilityStatus === "applicable" ? (
  <>
    <ChecklistResponseForm
      itemId={item.id}
      label={item.label}
      equipmentRef={checklist.equipmentRef ?? "équipement"}
      templates={item.commentTemplates}
      defaultResult={item.response?.result ?? null}
      defaultJustification={item.response?.justification ?? null}
      defaultComment={item.response?.comment ?? null}
    />

    {item.response?.id ? (
      <>
        <div className="mt-4 grid gap-3 lg:grid-cols-2">
          <div className="rounded-lg border border-line p-3">
            <p className="flex items-center gap-1.5 text-xs font-bold text-navy-900">
              <Ruler className="size-3.5" aria-hidden="true" />
              Mesures
            </p>
            {item.measurements.length > 0 ? (
              <ul className="mt-2 space-y-1.5 text-xs">
                {item.measurements.map((measurement) => (
                  <li key={measurement.id} className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold text-navy-950">
                      {measurement.value ?? "—"} {measurement.unit}
                    </span>
                    <Badge tone={measurementTones[measurement.result] ?? "neutral"}>
                      {MEASUREMENT_RESULT_LABELS[measurement.result] ?? measurement.result}
                    </Badge>
                    <span className="text-muted">{measurement.instrument ?? ""}</span>
                    {measurement.attachmentId ? (
                      <a
                        href={`/api/documents/${measurement.attachmentId}`}
                        className="font-semibold text-brand-700 hover:underline"
                      >
                        Justificatif
                      </a>
                    ) : null}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-1 text-xs text-muted">Aucune mesure.</p>
            )}
            <form action={addMeasurementAction} className="mt-2 space-y-2">
              <input type="hidden" name="responseId" value={item.response.id} />
              <div className="grid grid-cols-2 gap-2">
                <input name="value" type="number" step="any" required placeholder="Valeur *" className="h-9 rounded-lg border border-line bg-white px-2 text-xs" />
                <input name="unit" required defaultValue={item.measurementUnit ?? ""} placeholder="Unité *" className="h-9 rounded-lg border border-line bg-white px-2 text-xs" />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <input name="instrument" placeholder="Instrument" className="h-9 rounded-lg border border-line bg-white px-2 text-xs" />
                <input name="instrumentRef" placeholder="Référence instrument" className="h-9 rounded-lg border border-line bg-white px-2 text-xs" />
              </div>
              <input name="comment" placeholder="Commentaire" className="h-9 w-full rounded-lg border border-line bg-white px-2 text-xs" />
              <Button type="submit" size="sm" variant="secondary">Ajouter la mesure</Button>
              <p className="text-[10px] leading-4 text-muted">
                Aucun seuil validé n&apos;est configuré pour cette famille : le résultat reste indéterminé.
              </p>
            </form>
            {item.measurements.length > 0 ? (
              <form action={uploadMeasurementAttachmentAction} className="mt-2 space-y-1.5 border-t border-line pt-2">
                <input type="hidden" name="measurementId" value={item.measurements[item.measurements.length - 1].id} />
                <input name="document" type="file" required accept=".pdf,.jpg,.jpeg,.png,.webp,.txt" className="block w-full rounded-lg border border-line bg-white px-2 py-1.5 text-[10px]" />
                <Button type="submit" size="sm" variant="secondary">Joindre un justificatif</Button>
              </form>
            ) : null}
          </div>

          <div className="rounded-lg border border-line p-3">
            <p className="flex items-center gap-1.5 text-xs font-bold text-navy-900">
              <Camera className="size-3.5" aria-hidden="true" />
              Photos et documents
            </p>
            {item.photos.length > 0 ? (
              <div className="mt-2 grid grid-cols-2 gap-2">
                {item.photos.map((photo) => (
                  <a key={photo.id} href={`/api/documents/${photo.attachmentId}`} className="block">
                    {photo.mimeType.startsWith("image/") ? (
                      <Image
                        src={`/api/documents/${photo.attachmentId}`}
                        alt={photo.fileName}
                        width={240}
                        height={160}
                        unoptimized
                        className="h-24 w-full rounded-lg border border-line object-cover"
                      />
                    ) : (
                      <span className="flex h-24 items-center justify-center rounded-lg border border-line bg-navy-50 px-2 text-center text-[10px] text-navy-700">
                        {photo.fileName}
                      </span>
                    )}
                  </a>
                ))}
              </div>
            ) : (
              <p className="mt-1 text-xs text-muted">Aucune photo ou pièce jointe.</p>
            )}
            <form action={uploadChecklistPhotoAction} className="mt-2 space-y-2">
              <input type="hidden" name="responseId" value={item.response.id} />
              <input
                name="photo"
                type="file"
                required
                accept="image/jpeg,image/png,image/webp,application/pdf,text/plain"
                capture="environment"
                className="block w-full rounded-lg border border-line bg-white px-2 py-1.5 text-[11px]"
              />
              <Button type="submit" size="sm" variant="secondary">Ajouter la photo ou le document</Button>
            </form>
          </div>
        </div>

        {item.requiresSignature ? (
          <div className="mt-3 rounded-lg border border-warning-200 bg-warning-50/60 p-3">
            <p className="flex items-center gap-1.5 text-xs font-bold text-warning-900">
              <ShieldCheck className="size-3.5" aria-hidden="true" />
              Signature requise
            </p>
            {item.signature ? (
              <p className="mt-1 text-xs text-success-700">
                Signé par {item.signature.signerName} le {formatDateTime(item.signature.signedAt)}.
              </p>
            ) : (
              <form action={signChecklistItemAction} className="mt-2 space-y-1.5">
                <input type="hidden" name="itemId" value={item.id} />
                <input
                  name="comment"
                  placeholder="Commentaire de signature (optionnel)"
                  className="h-9 w-full rounded-lg border border-line bg-white px-2 text-xs"
                />
                <Button type="submit" size="sm" variant="secondary">
                  Signer ce contrôle
                </Button>
              </form>
            )}
          </div>
        ) : null}
      </>
    ) : (
      <p className="mt-2 text-[10px] leading-4 text-muted">
        Enregistrez le résultat pour saisir les mesures, photos et signatures.
      </p>
    )}
  </>
) : null}

{!editable && !item.response?.result ? (
                        <p className="mt-3 flex items-center gap-1.5 text-xs text-muted">
                          <CircleDot className="size-3.5" aria-hidden="true" />
                          Non renseigné.
                        </p>
                      ) : null}
                    </div>
                  );
                })}
                  </div>
                ))}
              </CardContent>
            </Card>
            );
          })}
        </div>
      )}

      {editable && workspace.checklists.length > 0 ? (
        <Card className="mt-4">
          <CardContent className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-sm font-semibold text-navy-950">Terminer la saisie terrain</p>
              <p className="mt-1 text-xs text-muted">
                Tous les contrôles obligatoires doivent être renseignés et aucun point d&apos;arrêt
                bloquant ne doit rester ouvert.
              </p>
            </div>
            <form action={completeWorkOrderAction}>
              <input type="hidden" name="workOrderId" value={workspace.workOrder.id} />
              <Button type="submit" variant={mandatoryMissing > 0 ? "secondary" : "primary"}>
                <CheckCircle2 className="size-4" aria-hidden="true" />
                Terminer et envoyer en validation
              </Button>
            </form>
          </CardContent>
        </Card>
      ) : null}

      {!canExecute && workspace.checklists.length > 0 ? (
        <div className="mt-4">
          <InlineNotice tone="warning" title="Consultation seule">
            Votre rôle ne permet pas de saisir les contrôles. Les données affichées restent en
            lecture seule.
          </InlineNotice>
        </div>
      ) : null}
    </>
  );
}

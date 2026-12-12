import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, CheckCircle2, ClipboardCheck, Flame, ShieldCheck, Wrench } from "lucide-react";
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
import { FormError } from "@/components/form-fields";
import { PERMISSIONS } from "@/lib/permissions";
import { formatDate, formatDateTime } from "@/lib/labels";
import {
  closeAnomalyAction,
  createCorrectiveActionAction,
  resolveAnomalyAction,
  updateAnomalyStatusAction,
  updateCorrectiveActionStatusAction,
  uploadAnomalyAttachmentAction,
  uploadCorrectiveActionAttachmentAction,
  validateAnomalyResolutionAction,
  verifyCorrectiveActionAction,
} from "@/server/actions/quality";
import { can, requireActor, requirePermission } from "@/server/auth/actor";
import { getAnomalyDetail } from "@/server/services/quality";
import { getOrganizationUsers } from "@/server/services/catalog";

export const metadata: Metadata = { title: "Fiche anomalie" };

export const dynamic = "force-dynamic";

const actionStatuses = [
  { value: "planned", label: "Planifiée" },
  { value: "in_progress", label: "En cours" },
  { value: "done", label: "Réalisée" },
  { value: "cancelled", label: "Annulée" },
];

export default async function AnomalyDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const actor = await requireActor();
  requirePermission(actor, PERMISSIONS.ANOMALY_READ);
  const { id } = await params;
  const detail = await getAnomalyDetail(actor, id);
  if (!detail) notFound();
  const query = await searchParams;
  const error = Array.isArray(query.error) ? query.error[0] : query.error;
  const canManage = can(actor, PERMISSIONS.ANOMALY_MANAGE) || can(actor, PERMISSIONS.WORK_ORDER_MANAGE);
  const canValidate = can(actor, PERMISSIONS.VALIDATION_PERFORM);
  const isCritical = detail.anomaly.severity === "critical";
  const isClosed = ["validated", "closed"].includes(detail.anomaly.status);
  const users = canManage ? await getOrganizationUsers(actor) : [];

  return (
    <>
      <div className="mb-4 flex flex-wrap items-center gap-4">
        <Link href="/anomalies" className="inline-flex items-center gap-1.5 text-xs font-semibold text-muted hover:text-navy-950">
          <ArrowLeft className="size-3.5" aria-hidden="true" />
          Retour aux anomalies
        </Link>
        {detail.anomaly.workOrderId ? (
          <Link href={`/work-orders/${detail.anomaly.workOrderId}`} className="text-xs font-semibold text-brand-700 hover:underline">
            Intervention {detail.anomaly.workOrderReference}
          </Link>
        ) : null}
      </div>

      <PageHeader
        eyebrow={detail.anomaly.reference}
        title={detail.anomaly.title}
        description={`${detail.anomaly.equipmentRef} · ${detail.anomaly.siteName} · ${detail.anomaly.customerName}`}
        actions={
          <>
            <StatusBadge kind="severity" value={detail.anomaly.severity} />
            <StatusBadge kind="anomaly" value={detail.anomaly.status} />
            <StatusBadge kind="priority" value={detail.anomaly.priority} />
          </>
        }
      />

      <FormError message={error} />

      {isCritical && !["validated", "closed"].includes(detail.anomaly.status) ? (
        <div className="mb-4">
          <InlineNotice tone="danger" title="Anomalie critique">
            Elle ne peut pas être clôturée par la fermeture de l&apos;intervention. Une résolution
            explicite, une preuve et une validation sont requises.
          </InlineNotice>
        </div>
      ) : null}

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1.4fr)_minmax(320px,1fr)]">
        <div className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle description="Constat, détection et responsabilité.">Informations</CardTitle>
            </CardHeader>
            <CardContent>
              <dl className="grid gap-4 sm:grid-cols-2">
                <DefinitionItem label="Équipement">{detail.anomaly.equipmentRef} · {detail.anomaly.categoryName}</DefinitionItem>
                <DefinitionItem label="Site">{detail.anomaly.siteName}</DefinitionItem>
                <DefinitionItem label="Intervention">
                  {detail.anomaly.workOrderId ? (
                    <Link href={`/work-orders/${detail.anomaly.workOrderId}`} className="text-brand-700 hover:underline">
                      {detail.anomaly.workOrderReference}
                    </Link>
                  ) : (
                    "—"
                  )}
                </DefinitionItem>
                <DefinitionItem label="Contrôle d'origine">
                  {detail.anomaly.controlItemId && detail.anomaly.workOrderId ? (
                    <Link
                      href={`/work-orders/${detail.anomaly.workOrderId}/execute#item-${detail.anomaly.controlItemId}`}
                      className="text-brand-700 hover:underline"
                    >
                      {detail.anomaly.controlLabel ?? "Contrôle"} · {detail.anomaly.controlResult ?? "—"}
                    </Link>
                  ) : (
                    "—"
                  )}
                </DefinitionItem>
                <DefinitionItem label="Détectée le">{formatDateTime(detail.anomaly.detectedAt)}</DefinitionItem>
                <DefinitionItem label="Détectée par">{detail.anomaly.detectedByName ?? "—"}</DefinitionItem>
                <DefinitionItem label="Responsable">{detail.anomaly.responsibleName ?? "—"}</DefinitionItem>
                <DefinitionItem label="Échéance">{formatDate(detail.anomaly.dueDate)}</DefinitionItem>
                <DefinitionItem label="Résolue le">{formatDateTime(detail.anomaly.resolvedAt)}</DefinitionItem>
                <DefinitionItem label="Validée par">{detail.anomaly.resolutionValidatedByName ?? "—"}</DefinitionItem>
                <DefinitionItem label="Preuve de résolution">{detail.anomaly.resolutionEvidence ?? "—"}</DefinitionItem>
              </dl>
              {detail.anomaly.description ? (
                <p className="mt-5 border-t border-line pt-4 text-sm leading-6 text-muted">{detail.anomaly.description}</p>
              ) : null}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle description="Photos et justificatifs privés de l'anomalie.">
                Pièces justificatives
              </CardTitle>
              <Badge tone="neutral">{detail.attachments.length}</Badge>
            </CardHeader>
            <CardContent className="pt-3">
              {detail.attachments.length === 0 ? (
                <p className="text-sm text-muted">Aucune pièce jointe.</p>
              ) : (
                <ul className="divide-y divide-line">
                  {detail.attachments.map((attachment) => (
                    <li key={attachment.id} className="flex items-center justify-between gap-2 py-2 first:pt-0 last:pb-0">
                      <span className="truncate text-xs text-navy-900">{attachment.fileName}</span>
                      <a href={`/api/documents/${attachment.attachmentId}`} className="text-xs font-bold text-brand-700 hover:underline">
                        Télécharger
                      </a>
                    </li>
                  ))}
                </ul>
              )}
              {canManage ? (
                <form action={uploadAnomalyAttachmentAction} className="mt-3 space-y-1.5 border-t border-line pt-3">
                  <input type="hidden" name="anomalyId" value={detail.anomaly.id} />
                  <input name="document" type="file" required accept=".pdf,.jpg,.jpeg,.png,.webp,.txt" className="block w-full rounded-lg border border-line bg-white px-2 py-1.5 text-[10px]" />
                  <Button type="submit" size="sm" variant="secondary">Joindre un justificatif</Button>
                </form>
              ) : null}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle description="Actions correctives et vérification.">Actions correctives</CardTitle>
              <Badge tone="neutral">{detail.correctiveActions.length}</Badge>
            </CardHeader>
            <CardContent className="pt-3">
              {detail.correctiveActions.length === 0 ? (
                <EmptyState title="Aucune action corrective" icon={<Wrench className="size-5" />} />
              ) : (
                <ul className="space-y-3">
                  {detail.correctiveActions.map((action) => (
                    <li key={action.id} className="rounded-lg border border-line p-3">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div>
                          <p className="text-sm font-semibold text-navy-950">{action.description}</p>
                          <p className="mt-1 text-xs text-muted">
                            Responsable : {action.ownerName ?? "—"} · échéance {formatDate(action.dueDate)}
                          </p>
                        </div>
                        <StatusBadge kind="corrective-action" value={action.status} />
                      </div>
                      {canManage ? (
                        <form action={updateCorrectiveActionStatusAction} className="mt-2 flex flex-wrap items-center gap-2">
                          <input type="hidden" name="actionId" value={action.id} />
                          <select name="status" defaultValue={action.status} className="h-9 rounded-lg border border-line bg-white px-2 text-xs">
                            {actionStatuses.map((status) => <option key={status.value} value={status.value}>{status.label}</option>)}
                          </select>
                          <Button type="submit" size="sm" variant="secondary">Mettre à jour</Button>
                        </form>
                      ) : null}
                      {canValidate && action.status === "done" ? (
                        <form action={verifyCorrectiveActionAction} className="mt-2">
                          <input type="hidden" name="actionId" value={action.id} />
                          <Button type="submit" size="sm" variant="secondary">
                            <ShieldCheck className="size-3.5" aria-hidden="true" />
                            Vérifier l&apos;action
                          </Button>
                        </form>
                      ) : null}
                      {action.attachments.length > 0 ? (
                        <ul className="mt-2 space-y-1 border-t border-line pt-2">
                          {action.attachments.map((attachment) => (
                            <li key={attachment.id} className="flex items-center justify-between gap-2 text-[10px]">
                              <span className="truncate text-navy-800">{attachment.fileName}</span>
                              <a href={`/api/documents/${attachment.attachmentId}`} className="font-bold text-brand-700 hover:underline">
                                Télécharger
                              </a>
                            </li>
                          ))}
                        </ul>
                      ) : null}
                      {canManage ? (
                        <form action={uploadCorrectiveActionAttachmentAction} className="mt-2 flex flex-wrap gap-1.5 border-t border-line pt-2">
                          <input type="hidden" name="actionId" value={action.id} />
                          <input name="document" type="file" required accept=".pdf,.jpg,.jpeg,.png,.webp,.txt" className="min-w-40 flex-1 rounded-lg border border-line bg-white px-2 py-1 text-[10px]" />
                          <Button type="submit" size="sm" variant="secondary">Joindre</Button>
                        </form>
                      ) : null}
                    </li>
                  ))}
                </ul>
              )}

              {canManage && !isClosed ? (
                <details className="mt-4 rounded-lg border border-line bg-navy-50/40 p-3">
                  <summary className="flex cursor-pointer items-center gap-1.5 text-xs font-bold text-navy-900">
                    <Wrench className="size-3.5" aria-hidden="true" />
                    Ajouter une action corrective
                  </summary>
                  <form action={createCorrectiveActionAction} className="mt-3 space-y-2">
                    <input type="hidden" name="anomalyId" value={detail.anomaly.id} />
                    <input name="description" required placeholder="Action corrective *" className="h-10 w-full rounded-lg border border-line bg-white px-3 text-sm" />
                    <div className="grid grid-cols-2 gap-2">
                      <select name="ownerId" className="h-10 rounded-lg border border-line bg-white px-3 text-sm">
                        <option value="">Responsable</option>
                        {users.map((user) => <option key={user.id} value={user.id}>{user.name}</option>)}
                      </select>
                      <input name="dueDate" type="date" className="h-10 rounded-lg border border-line bg-white px-3 text-sm" />
                    </div>
                    <Button type="submit" size="sm">Ajouter l&apos;action</Button>
                  </form>
                </details>
              ) : null}
            </CardContent>
          </Card>
        </div>

        <div className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle description="Progression et résolution.">Traitement</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {canManage && !isClosed ? (
                <div className="flex flex-wrap gap-2">
                  <form action={updateAnomalyStatusAction}>
                    <input type="hidden" name="anomalyId" value={detail.anomaly.id} />
                    <input type="hidden" name="status" value="acknowledged" />
                    <Button type="submit" size="sm" variant="secondary">Prendre en compte</Button>
                  </form>
                  <form action={updateAnomalyStatusAction}>
                    <input type="hidden" name="anomalyId" value={detail.anomaly.id} />
                    <input type="hidden" name="status" value="in_progress" />
                    <Button type="submit" size="sm" variant="secondary">Démarrer le traitement</Button>
                  </form>
                </div>
              ) : null}

              {canManage && !isClosed ? (
                <form action={resolveAnomalyAction} className="border-t border-line pt-3">
                  <input type="hidden" name="anomalyId" value={detail.anomaly.id} />
                  <label htmlFor="resolutionEvidence" className="mb-1.5 block text-xs font-semibold text-navy-900">
                    Preuve de résolution
                  </label>
                  <textarea
                    id="resolutionEvidence"
                    name="resolutionEvidence"
                    required
                    rows={3}
                    defaultValue={detail.anomaly.resolutionEvidence ?? ""}
                    placeholder="PV, essai, photo, référence…"
                    className="w-full rounded-lg border border-line bg-white px-3 py-2 text-sm"
                  />
                  <Button type="submit" size="sm" className="mt-2">
                    <CheckCircle2 className="size-3.5" aria-hidden="true" />
                    Marquer résolue
                  </Button>
                </form>
              ) : null}

              {canValidate && detail.anomaly.status === "resolved" ? (
                <form action={validateAnomalyResolutionAction} className="border-t border-line pt-3">
                  <input type="hidden" name="anomalyId" value={detail.anomaly.id} />
                  <Button type="submit" size="sm">
                    <ShieldCheck className="size-3.5" aria-hidden="true" />
                    Valider la résolution
                  </Button>
                </form>
              ) : null}

              {canManage && ["resolved", "validated"].includes(detail.anomaly.status) ? (
                <form action={closeAnomalyAction} className="border-t border-line pt-3">
                  <input type="hidden" name="anomalyId" value={detail.anomaly.id} />
                  <Button type="submit" size="sm" variant="secondary">
                    Clôturer l&apos;anomalie
                  </Button>
                </form>
              ) : null}

              {isClosed ? (
                <p className="text-xs text-muted">
                  Anomalie clôturée. L&apos;historique et les preuves restent consultables.
                </p>
              ) : null}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle description="Rappel d'intégrité.">Gouvernance</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 text-xs leading-5 text-muted">
              <p className="flex items-start gap-2">
                <Flame className="mt-0.5 size-4 shrink-0 text-danger-500" aria-hidden="true" />
                Une anomalie critique exige une validation explicite avant clôture.
              </p>
              <p className="flex items-start gap-2">
                <ClipboardCheck className="mt-0.5 size-4 shrink-0 text-brand-600" aria-hidden="true" />
                La clôture de l&apos;intervention n&apos;entraîne aucune clôture automatique des anomalies.
              </p>
              {detail.anomaly.workOrderId ? (
                <LinkButton href={`/work-orders/${detail.anomaly.workOrderId}`} variant="secondary" size="sm">
                  Voir l&apos;intervention
                </LinkButton>
              ) : null}
            </CardContent>
          </Card>
        </div>
      </div>
    </>
  );
}

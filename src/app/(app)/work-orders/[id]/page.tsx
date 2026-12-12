import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ArrowLeft,
  Boxes,
  CalendarDays,
  ClipboardCheck,
  DoorOpen,
  FileText,
  Flame,
  ListChecks,
  ShieldAlert,
  UserRound,
} from "lucide-react";
import { WorkOrderStepper } from "@/components/work-order-stepper";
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
  ProgressBar,
  StatusBadge,
} from "@/components/ui";
import {
  ANOMALY_STATUS_LABELS,
  AUTHORIZATION_OPERATION_LABELS,
  WORK_ORDER_TYPE_LABELS,
  formatDate,
  formatDateTime,
  labelFor,
} from "@/lib/labels";
import { PERMISSIONS } from "@/lib/permissions";
import { generateChecklistsAction } from "@/server/actions/procedures";
import { generateReportAction } from "@/server/actions/reports";
import {
  closeWorkOrderAction,
  decideValidationAction,
} from "@/server/actions/validation";
import {
  addWorkOrderAssignmentAction,
  addWorkOrderEquipmentAction,
  removeWorkOrderAssignmentAction,
  requestMissingProcedureAction,
} from "@/server/actions/execution";
import {
  createStopPointAction,
  decideAuthorizationAction,
  releaseStopPointAction,
  requestAuthorizationAction,
  restoreAuthorizationAction,
} from "@/server/actions/quality";
import { can, requireActor, requireAnyPermission } from "@/server/auth/actor";
import { getEquipmentOptionsForSite, getOrganizationUsers } from "@/server/services/catalog";
import { getWorkOrderDetail } from "@/server/services/portfolio";
import { getWorkOrderChecklistCoverage } from "@/server/services/procedures";
import { getReportsForWorkOrder } from "@/server/services/reports";
import { getWorkOrderValidationState } from "@/server/services/validation";
import {
  getStopPointsForWorkOrder,
  getWorkOrderAuthorizations,
} from "@/server/services/quality";

export const metadata: Metadata = {
  title: "Fiche intervention",
};

export const dynamic = "force-dynamic";

export default async function WorkOrderDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const actor = await requireActor();
  requireAnyPermission(actor, [
    PERMISSIONS.WORK_ORDER_READ_ALL,
    PERMISSIONS.WORK_ORDER_READ_BU,
    PERMISSIONS.WORK_ORDER_READ_SITE,
    PERMISSIONS.WORK_ORDER_READ_ASSIGNED,
    PERMISSIONS.WORK_ORDER_EXECUTE,
    PERMISSIONS.WORK_ORDER_MANAGE,
  ]);
  const { id } = await params;
  const detail = await getWorkOrderDetail(actor, id);

  if (!detail) notFound();

  const query = await searchParams;
  const error = Array.isArray(query.error) ? query.error[0] : query.error;
  const generated = Array.isArray(query.generated) ? query.generated[0] : query.generated;
  const skipped = Array.isArray(query.skipped) ? query.skipped[0] : query.skipped;
  const completed = query.completed === "1";
  const missingChecklists = Number(
    Array.isArray(query.missing) ? query.missing[0] : query.missing ?? 0,
  );
  const { workOrder, equipment, assignments, anomalies, validations, stopPoints, checklists } = detail;
  const canManageWorkOrder = can(actor, PERMISSIONS.WORK_ORDER_MANAGE);
  const canExecute =
    can(actor, PERMISSIONS.WORK_ORDER_EXECUTE) || canManageWorkOrder;
  const canApproveAuthorization = can(actor, PERMISSIONS.AUTHORIZATION_APPROVE);
  const canManageChecklists =
    can(actor, PERMISSIONS.WORK_ORDER_MANAGE) ||
    can(actor, PERMISSIONS.PROCEDURE_MANAGE) ||
    can(actor, PERMISSIONS.WORK_ORDER_EXECUTE);
  const [users, siteEquipment] = canManageWorkOrder
    ? await Promise.all([
        getOrganizationUsers(actor),
        getEquipmentOptionsForSite(actor, workOrder.siteId),
      ])
    : [[], []];
  const [authorizations, stopPointDetails] = await Promise.all([
    getWorkOrderAuthorizations(actor, workOrder.id),
    getStopPointsForWorkOrder(actor, workOrder.id),
  ]);
  const checklistCoverage = await getWorkOrderChecklistCoverage(actor, workOrder.id);
  const uncoveredEquipment = checklistCoverage.filter((row) => !row.hasChecklist);
  const canValidate = can(actor, PERMISSIONS.VALIDATION_PERFORM);
  const canGenerateReport = can(actor, PERMISSIONS.REPORT_GENERATE);
  const canCloseWorkOrder =
    can(actor, PERMISSIONS.WORK_ORDER_MANAGE) || canValidate;
  const [validationState, report] = await Promise.all([
    getWorkOrderValidationState(actor, workOrder.id),
    getReportsForWorkOrder(actor, workOrder.id),
  ]);
  const blockingStopPoints = stopPoints.filter((point) => point.blocking && point.status !== "released");
  const openCriticalAnomalies = anomalies.filter(
    (anomaly) => anomaly.severity === "critical" && !["validated", "closed"].includes(anomaly.status),
  );
  const pendingValidations = validations.filter((validation) => validation.decision === "pending");

  return (
    <>
      <div className="mb-4">
        <Link
          href="/work-orders"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-muted hover:text-navy-950"
        >
          <ArrowLeft className="size-3.5" aria-hidden="true" />
          Retour aux interventions
        </Link>
      </div>

      <PageHeader
        eyebrow={workOrder.reference}
        title={workOrder.title}
        description={`${workOrder.customerName} · ${workOrder.siteName}`}
        actions={
          <>
            <StatusBadge kind="work-order" value={workOrder.status} />
            <StatusBadge kind="priority" value={workOrder.priority} />
            {canManageWorkOrder && !["closed", "cancelled"].includes(workOrder.status) ? (
              <LinkButton href={`/work-orders/${workOrder.id}/edit`} variant="secondary">
                Modifier
              </LinkButton>
            ) : null}
            {canExecute && !["closed", "cancelled"].includes(workOrder.status) ? (
              <LinkButton href={`/work-orders/${workOrder.id}/execute`}>
                {workOrder.status === "in_progress" ? "Exécuter" : "Ouvrir l'exécution"}
              </LinkButton>
            ) : null}
          </>
        }
      />

      <Card className="mb-4">
        <CardContent>
          <WorkOrderStepper status={workOrder.status} />
        </CardContent>
      </Card>

      <div className="mb-4 space-y-3">
        {completed ? (
          <InlineNotice tone="success" title="Intervention terminée et envoyée en validation">
            Les contrôles et mesures sont enregistrés. Les niveaux de validation applicables ont été
            initialisés et attendent leur décision.
          </InlineNotice>
        ) : null}
        {query.validation === "approved" ? (
          <InlineNotice tone="success" title="Validation enregistrée">
            La décision et sa signature simple ont été tracées. Les niveaux restants doivent encore
            être approuvés avant la clôture.
          </InlineNotice>
        ) : null}
        {query.validation === "rejected" ? (
          <InlineNotice tone="warning" title="Validation refusée">
            L&apos;intervention repasse en cours. Les corrections doivent être apportées puis une
            nouvelle soumission créera un nouveau cycle de validation.
          </InlineNotice>
        ) : null}
        {query.closed === "1" ? (
          <InlineNotice tone="success" title="Intervention clôturée">
            Tous les niveaux requis étaient approuvés et aucune anomalie critique ouverte ne
            bloquait la clôture.
          </InlineNotice>
        ) : null}
        {typeof query.report === "string" ? (
          <InlineNotice tone="success" title={`Rapport ${query.report} généré`}>
            Le PDF est archivé avec une empreinte SHA-256 et peut être téléchargé depuis la section
            Validation et restitution.
          </InlineNotice>
        ) : null}
        {error ? <InlineNotice tone="danger" title="Action impossible">{error}</InlineNotice> : null}
        {missingChecklists > 0 ? (
          <InlineNotice tone="warning" title={`${missingChecklists} équipement(s) sans procédure applicable`}>
            Certains équipements n&apos;ont pas reçu de checklist. Vérifiez qu&apos;une procédure publiée
            existe pour leur famille et le type d&apos;intervention.
          </InlineNotice>
        ) : null}
        {query.requested === "1" ? (
          <InlineNotice tone="success" title="Demande de fiche enregistrée">
            La demande est tracée pour l&apos;équipement concerné. Aucune procédure n&apos;est
            sélectionnée automatiquement à la place du référentiel validé.
          </InlineNotice>
        ) : null}
        {generated ? (
          <InlineNotice tone="success" title={`${generated} checklist(s) générée(s)`}>
            {skipped && Number(skipped) > 0
              ? `${skipped} checklist(s) déjà existante(s) n'ont pas été dupliquées.`
              : "Les points de contrôle ont été créés à partir de la procédure publiée applicable."}
          </InlineNotice>
        ) : null}
        {blockingStopPoints.length > 0 ? (
          <InlineNotice
            tone="danger"
            title={`${blockingStopPoints.length} point(s) d'arrêt bloquant(s) non levé(s)`}
          >
            La progression et la clôture de cette intervention restent bloquées tant que les points
            d&apos;arrêt obligatoires ne sont pas levés avec une preuve.
          </InlineNotice>
        ) : null}
        {openCriticalAnomalies.length > 0 ? (
          <InlineNotice tone="danger" title={`${openCriticalAnomalies.length} anomalie(s) critique(s) ouverte(s)`}>
            La clôture de l&apos;intervention ne résoudra pas ces anomalies. Une validation explicite
            et une preuve de résolution sont requises.
          </InlineNotice>
        ) : null}
        {pendingValidations.length > 0 ? (
          <InlineNotice tone="warning" title={`${pendingValidations.length} validation(s) en attente`}>
            L&apos;intervention ne peut pas être considérée comme validée avant la décision du
            niveau de validation concerné.
          </InlineNotice>
        ) : null}
      </div>

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1.5fr)_minmax(320px,1fr)]">
        <div className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle description="Informations de planification et de rattachement.">
                Informations générales
              </CardTitle>
            </CardHeader>
            <CardContent>
              <dl className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                <DefinitionItem label="Client">{workOrder.customerName}</DefinitionItem>
                <DefinitionItem label="Site">{workOrder.siteName}</DefinitionItem>
                <DefinitionItem label="Entité">{workOrder.businessUnitName ?? "—"}</DefinitionItem>
                <DefinitionItem label="Type">
                  {labelFor(WORK_ORDER_TYPE_LABELS, workOrder.type)}
                </DefinitionItem>
                <DefinitionItem label="Responsable">
                  {workOrder.responsibleName ?? "Non affecté"}
                </DefinitionItem>
                <DefinitionItem label="Date prévue">{formatDate(workOrder.scheduledDate)}</DefinitionItem>
                <DefinitionItem label="Début réel">{formatDateTime(workOrder.startedAt)}</DefinitionItem>
                <DefinitionItem label="Fin réelle">{formatDateTime(workOrder.completedAt)}</DefinitionItem>
                <DefinitionItem label="Procédure applicable">
                  {workOrder.procedureReference ? (
                    <span>
                      {workOrder.procedureReference}
                      {workOrder.procedureVersion ? ` · v${workOrder.procedureVersion}` : ""}
                    </span>
                  ) : (
                    "—"
                  )}
                </DefinitionItem>
              </dl>
              {workOrder.description ? (
                <p className="mt-5 border-t border-line pt-4 text-sm leading-6 text-muted">
                  {workOrder.description}
                </p>
              ) : null}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle description="Équipements rattachés à l'ordre de travail.">
                Équipements concernés
              </CardTitle>
              <Badge tone="neutral">{equipment.length}</Badge>
            </CardHeader>
            <CardContent className="px-0 pb-0 pt-2">
              {equipment.length === 0 ? (
                <EmptyState title="Aucun équipement rattaché" icon={<Boxes className="size-5" />} />
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[640px] text-left text-sm">
                    <thead>
                      <tr className="border-y border-line bg-navy-50/60 text-[10px] font-bold uppercase tracking-[0.1em] text-muted">
                        <th scope="col" className="px-5 py-2.5">Référence</th>
                        <th scope="col" className="px-5 py-2.5">Famille</th>
                        <th scope="col" className="px-5 py-2.5">Localisation</th>
                        <th scope="col" className="px-5 py-2.5">État</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-line">
                      {equipment.map((item) => (
                        <tr key={item.id}>
                          <td className="px-5 py-3">
                            <Link
                              href={`/equipment/${item.id}`}
                              className="font-mono text-xs font-bold text-brand-700 hover:underline"
                            >
                              {item.internalRef}
                            </Link>
                          </td>
                          <td className="px-5 py-3 text-xs text-muted">{item.categoryName}</td>
                          <td className="px-5 py-3 text-xs text-muted">{item.locationNote ?? "—"}</td>
                          <td className="px-5 py-3">
                            <StatusBadge kind="equipment" value={item.status} />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
              {canManageWorkOrder ? (
                <form action={addWorkOrderEquipmentAction} className="mt-4 flex flex-wrap items-end gap-2 border-t border-line px-5 pb-4 pt-3">
                  <input type="hidden" name="workOrderId" value={workOrder.id} />
                  <div className="min-w-48 flex-1">
                    <label htmlFor="equipmentId" className="mb-1 block text-[10px] font-semibold text-navy-900">
                      Ajouter un équipement du site
                    </label>
                    <select id="equipmentId" name="equipmentId" required className="h-9 w-full rounded-lg border border-line bg-white px-2 text-xs">
                      <option value="">Sélectionner</option>
                      {siteEquipment
                        .filter((option) => !equipment.some((linked) => linked.id === option.id))
                        .map((option) => (
                          <option key={option.id} value={option.id}>
                            {option.internalRef} · {option.categoryName}
                          </option>
                        ))}
                    </select>
                  </div>
                  <Button type="submit" size="sm" variant="secondary">Ajouter</Button>
                </form>
              ) : null}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle description="Points de contrôle générés depuis la procédure publiée applicable.">
                Checklists
              </CardTitle>
              <Badge tone="neutral">{checklists.length}</Badge>
            </CardHeader>
            <CardContent className="pt-3">
              {checklists.length === 0 ? (
                <EmptyState
                  title="Aucune checklist générée"
                  description="Générez les checklists à partir de la procédure applicable et des équipements concernés."
                  icon={<ListChecks className="size-5" />}
                />
              ) : (
                <ul className="space-y-3">
                  {checklists.map((checklist) => {
                    const progress = checklist.totalItems > 0 ? checklist.answeredItems / checklist.totalItems : 0;
                    return (
                      <li key={checklist.id} className="rounded-lg border border-line p-3">
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div>
                            <p className="text-sm font-semibold text-navy-950">
                              {checklist.equipmentRef ?? "Checklist générale"}
                            </p>
                            <p className="mt-0.5 font-mono text-[10px] text-muted">
                              {checklist.procedureReference} · v{checklist.versionNumber} · {checklist.status}
                            </p>
                          </div>
                          <Badge tone={checklist.answeredItems === checklist.totalItems && checklist.totalItems > 0 ? "success" : "info"}>
                            {checklist.answeredItems}/{checklist.totalItems}
                          </Badge>
                        </div>
                        <ProgressBar value={progress} className="mt-3" tone={progress === 1 ? "success" : "brand"} />
                        <div className="mt-2 flex items-center justify-between gap-2">
                          <p className="text-[10px] text-muted">
                            {checklist.answeredItems === checklist.totalItems && checklist.totalItems > 0
                              ? "Tous les contrôles sont renseignés."
                              : "Saisie disponible dans l'espace d'exécution."}
                          </p>
                          {canExecute ? (
                            <LinkButton href={`/work-orders/${workOrder.id}/execute`} size="sm" variant="secondary">
                              Exécuter
                            </LinkButton>
                          ) : null}
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}

              {uncoveredEquipment.length > 0 ? (
                <div className="mt-4 rounded-lg border border-warning-200 bg-warning-50/60 p-3">
                  <p className="text-xs font-bold text-warning-900">
                    Équipements sans fiche applicable ({uncoveredEquipment.length})
                  </p>
                  <ul className="mt-2 space-y-2">
                    {uncoveredEquipment.map((row) => (
                      <li key={row.equipmentId} className="rounded-lg border border-warning-200 bg-white p-2">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div>
                            <p className="text-xs font-semibold text-navy-950">{row.internalRef}</p>
                            <p className="text-[10px] text-muted">{row.categoryName}</p>
                          </div>
                          {row.requestStatus ? (
                            <Badge tone={row.requestStatus === "fulfilled" ? "success" : "warning"}>
                              Demande {row.requestStatus === "open" ? "ouverte" : row.requestStatus}
                            </Badge>
                          ) : null}
                        </div>
                        {canExecute ? (
                          <form action={requestMissingProcedureAction} className="mt-2 flex flex-wrap gap-1.5">
                            <input type="hidden" name="workOrderId" value={workOrder.id} />
                            <input type="hidden" name="equipmentId" value={row.equipmentId} />
                            <input
                              name="message"
                              defaultValue={row.requestMessage ?? ""}
                              placeholder="Précision pour la fiche manquante (optionnel)"
                              className="h-8 min-w-48 flex-1 rounded-lg border border-line bg-white px-2 text-[11px]"
                            />
                            <Button type="submit" size="sm" variant="secondary">
                              {row.requestStatus ? "Relancer la demande" : "Demander la fiche"}
                            </Button>
                          </form>
                        ) : null}
                      </li>
                    ))}
                  </ul>
                  <p className="mt-2 text-[10px] leading-4 text-muted">
                    Aucune procédure n&apos;est choisie arbitrairement : la fiche doit être publiée dans
                    le référentiel par un rôle habilité.
                  </p>
                </div>
              ) : null}

              {canManageChecklists ? (
                <form action={generateChecklistsAction} className="mt-4 border-t border-line pt-3">
                  <input type="hidden" name="workOrderId" value={workOrder.id} />
                  <Button type="submit" size="sm" variant="secondary">
                    <ListChecks className="size-3.5" aria-hidden="true" />
                    {checklists.length === 0 ? "Générer les checklists" : "Générer les checklists manquantes"}
                  </Button>
                  <p className="mt-2 text-[10px] leading-4 text-muted">
                    Une checklist existante n&apos;est jamais dupliquée pour le même équipement et la
                    même version de procédure.
                  </p>
                </form>
              ) : null}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle description="Anomalies rattachées à cette intervention.">
                Anomalies
              </CardTitle>
              <Badge tone={openCriticalAnomalies.length > 0 ? "danger" : "neutral"}>
                {anomalies.length}
              </Badge>
            </CardHeader>
            <CardContent className="px-0 pb-0 pt-2">
              {anomalies.length === 0 ? (
                <EmptyState title="Aucune anomalie rattachée" icon={<ShieldAlert className="size-5" />} />
              ) : (
                <ul className="divide-y divide-line">
                  {anomalies.map((anomaly) => (
                    <li key={anomaly.id} className="flex flex-wrap items-start justify-between gap-3 px-5 py-3">
                      <div className="min-w-0">
                        <Link href={`/anomalies/${anomaly.id}`} className="font-mono text-[10px] font-bold text-brand-700 hover:underline">
                          {anomaly.reference}
                        </Link>
                        <Link href={`/anomalies/${anomaly.id}`} className="mt-0.5 block text-sm font-semibold text-navy-950 hover:underline">
                          {anomaly.title}
                        </Link>
                        <p className="mt-1 text-xs text-muted">
                          {labelFor(ANOMALY_STATUS_LABELS, anomaly.status)} · échéance{" "}
                          {formatDate(anomaly.dueDate)}
                        </p>
                      </div>
                      <StatusBadge kind="severity" value={anomaly.severity} />
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>
        </div>

        <div className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle description="Techniciens et encadrants affectés.">Affectations</CardTitle>
            </CardHeader>
            <CardContent className="pt-3">
              {assignments.length === 0 ? (
                <p className="text-sm text-muted">Aucune affectation enregistrée.</p>
              ) : (
                <ul className="divide-y divide-line">
                  {assignments.map((assignment) => (
                    <li key={assignment.userId} className="flex items-center gap-3 py-3 first:pt-0 last:pb-0">
                      <span className="flex size-8 items-center justify-center rounded-full bg-navy-50 text-navy-600">
                        <UserRound className="size-4" aria-hidden="true" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-semibold text-navy-950">{assignment.name}</p>
                        <p className="text-[10px] text-muted">{assignment.roleOnJob}</p>
                      </div>
                      {canManageWorkOrder ? (
                        <form action={removeWorkOrderAssignmentAction}>
                          <input type="hidden" name="workOrderId" value={workOrder.id} />
                          <input type="hidden" name="userId" value={assignment.userId} />
                          <button type="submit" className="text-[10px] font-semibold text-danger-600 hover:underline">
                            Retirer
                          </button>
                        </form>
                      ) : null}
                    </li>
                  ))}
                </ul>
              )}
              {canManageWorkOrder ? (
                <details className="mt-4 rounded-lg border border-line bg-navy-50/40 p-3">
                  <summary className="cursor-pointer text-xs font-bold text-navy-900">Affecter un utilisateur</summary>
                  <form action={addWorkOrderAssignmentAction} className="mt-3 space-y-2">
                    <input type="hidden" name="workOrderId" value={workOrder.id} />
                    <select name="userId" required className="h-10 w-full rounded-lg border border-line bg-white px-3 text-sm">
                      <option value="">Sélectionner un utilisateur</option>
                      {users.map((user) => (
                        <option key={user.id} value={user.id}>{user.name}</option>
                      ))}
                    </select>
                    <select name="roleOnJob" className="h-10 w-full rounded-lg border border-line bg-white px-3 text-sm">
                      <option value="technician">Technicien</option>
                      <option value="team_lead">Chef d&apos;équipe</option>
                      <option value="supervisor">Encadrant</option>
                    </select>
                    <Button type="submit" size="sm">Affecter</Button>
                  </form>
                </details>
              ) : null}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle description="Décisions, signatures et clôture de l'intervention.">
                Validation et restitution
              </CardTitle>
              {validationState ? (
                <Badge tone={validationState.progress.allApproved ? "success" : "warning"}>
                  {validationState.progress.approvedCount}/{validationState.progress.totalRequired}
                </Badge>
              ) : null}
            </CardHeader>
            <CardContent className="pt-3">
              {!validationState || validationState.applicableRules.length === 0 ? (
                <p className="text-sm text-muted">
                  Aucune règle de validation active. La validation ne peut pas être initialisée.
                </p>
              ) : (
                <>
                  <div className="mb-3 rounded-lg border border-line bg-navy-50/60 px-3 py-2">
                    <p className="text-[10px] font-bold uppercase tracking-wide text-muted">
                      Cycle {validationState.cycle} · priorité {validationState.priority}
                    </p>
                    <p className="mt-1 text-xs text-navy-800">
                      {validationState.progress.allApproved
                        ? "Tous les niveaux requis sont approuvés."
                        : validationState.progress.nextLevel === null
                          ? "Aucun niveau requis."
                          : `Niveau attendu : ${
                              validationState.applicableRules.find(
                                (rule) => rule.level === validationState.progress.nextLevel,
                              )?.label ?? validationState.progress.nextLevel
                            }.`}
                    </p>
                    {validationState.isCritical ? (
                      <p className="mt-1 text-[10px] text-danger-700">
                        Intervention critique : les niveaux supplémentaires obligatoires
                        s&apos;appliquent.
                      </p>
                    ) : null}
                  </div>

                  <ul className="space-y-3">
                    {validationState.applicableRules.map((rule) => {
                      const row = validationState.validations.find(
                        (validation) => validation.level === rule.level,
                      );
                      const canDecide =
                        canValidate &&
                        validationState.status === "pending_validation" &&
                        validationState.progress.nextLevel === rule.level &&
                        row?.decision === "pending";
                      return (
                        <li key={rule.level} className="rounded-lg border border-line px-3 py-2.5">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div>
                              <p className="text-xs font-bold uppercase tracking-wide text-navy-800">
                                {rule.label}
                              </p>
                              <p className="text-[10px] text-muted">
                                Niveau {rule.position}
                                {rule.criticalOnly ? " · critique uniquement" : ""}
                              </p>
                            </div>
                            <StatusBadge kind="validation" value={row?.decision ?? "pending"} />
                          </div>
                          {row?.validatorName ? (
                            <p className="mt-1 text-xs text-muted">
                              {row.validatorName} · {formatDateTime(row.decidedAt)}
                            </p>
                          ) : (
                            <p className="mt-1 text-xs text-muted">En attente de décision.</p>
                          )}
                          {row?.comment ? (
                            <p className="mt-1 text-xs leading-5 text-navy-800">
                              Commentaire : {row.comment}
                            </p>
                          ) : null}
                          {row?.signature ? (
                            <p className="mt-1 break-all font-mono text-[9px] text-muted">
                              Signature simple · {row.signature.signerName} (
                              {row.signature.signerRole}) · empreinte{" "}
                              {row.signature.evidenceHash.slice(0, 20)}…
                            </p>
                          ) : null}
                          {canDecide && row ? (
                            <form action={decideValidationAction} className="mt-2 space-y-2 border-t border-line pt-2">
                              <input type="hidden" name="validationId" value={row.id} />
                              <textarea
                                name="comment"
                                rows={2}
                                placeholder="Commentaire de validation (obligatoire en cas de rejet)"
                                className="w-full rounded-lg border border-line bg-white px-2 py-1.5 text-xs"
                              />
                              <div className="flex flex-wrap gap-2">
                                <Button type="submit" name="decision" value="approved" size="sm">
                                  Approuver et signer
                                </Button>
                                <Button
                                  type="submit"
                                  name="decision"
                                  value="rejected"
                                  size="sm"
                                  variant="danger"
                                >
                                  Rejeter et renvoyer en cours
                                </Button>
                              </div>
                              <p className="text-[10px] leading-4 text-muted">
                                Signature simple tracée avec nom, rôle, horodatage et empreinte
                                SHA-256. Signature non qualifiée.
                              </p>
                            </form>
                          ) : null}
                        </li>
                      );
                    })}
                  </ul>
                </>
              )}

              {validationState?.status === "validated" ? (
                <div className="mt-4 rounded-lg border border-success-200 bg-success-50/60 p-3">
                  <p className="text-xs font-bold text-success-700">
                    Intervention validée : clôture possible
                  </p>
                  {canCloseWorkOrder ? (
                    <form action={closeWorkOrderAction} className="mt-2">
                      <input type="hidden" name="workOrderId" value={workOrder.id} />
                      <Button type="submit" size="sm">
                        Clôturer l&apos;intervention
                      </Button>
                    </form>
                  ) : (
                    <p className="mt-1 text-[10px] text-muted">
                      Votre rôle ne permet pas de clôturer l&apos;intervention.
                    </p>
                  )}
                </div>
              ) : null}

              {validationState &&
              (validationState.status === "validated" || validationState.status === "closed") ? (
                <div className="mt-4 border-t border-line pt-3">
                  <p className="flex items-center gap-1.5 text-xs font-bold text-navy-900">
                    <FileText className="size-3.5" aria-hidden="true" />
                    Rapport PDF
                  </p>
                  {report && report.versions.length > 0 ? (
                    <ul className="mt-2 space-y-1.5">
                      {report.versions.map((version) => (
                        <li
                          key={version.id}
                          className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-line px-2 py-1.5 text-xs"
                        >
                          <span>
                            {report.reportNumber} · v{version.versionNumber} ·{" "}
                            {formatDateTime(version.generatedAt)}
                          </span>
                          <a
                            href={`/api/reports/${version.id}`}
                            className="font-bold text-brand-700 hover:underline"
                            target="_blank"
                            rel="noreferrer"
                          >
                            Télécharger le PDF
                          </a>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="mt-1 text-xs text-muted">Aucun rapport généré.</p>
                  )}
                  {canGenerateReport ? (
                    <form action={generateReportAction} className="mt-2">
                      <input type="hidden" name="workOrderId" value={workOrder.id} />
                      <Button type="submit" size="sm" variant="secondary">
                        <FileText className="size-3.5" aria-hidden="true" />
                        {report ? "Générer une nouvelle version" : "Générer le rapport PDF"}
                      </Button>
                    </form>
                  ) : null}
                  <p className="mt-2 text-[10px] leading-4 text-muted">
                    Le PDF est stocké hors du dossier public, avec empreinte SHA-256 et version
                    archivée immuable.
                  </p>
                </div>
              ) : null}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle description="Opérations sensibles et remises en service.">
                Autorisations
              </CardTitle>
              <Link href="/authorizations" className="text-[10px] font-bold text-brand-700 hover:underline">
                Registre
              </Link>
            </CardHeader>
            <CardContent className="pt-3">
              {authorizations.length === 0 ? (
                <p className="text-sm text-muted">Aucune autorisation demandée.</p>
              ) : (
                <ul className="space-y-2">
                  {authorizations.map((authorization) => (
                    <li key={authorization.id} className="rounded-lg border border-line px-3 py-2.5">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div>
                          <p className="text-sm font-semibold text-navy-950">
                            {labelFor(AUTHORIZATION_OPERATION_LABELS, authorization.operationType)}
                          </p>
                          <p className="mt-0.5 text-[10px] text-muted">
                            {authorization.equipmentRef ?? "Équipement non précisé"} · {authorization.requestedByName ?? "—"}
                          </p>
                        </div>
                        <StatusBadge kind="authorization" value={authorization.status} />
                      </div>
                      <p className="mt-1.5 text-xs leading-5 text-muted">{authorization.justification}</p>
                      <p className="mt-1 text-[10px] text-muted">
                        {formatDateTime(authorization.startsAt)} → {formatDateTime(authorization.endsAt)}
                      </p>
                      {canApproveAuthorization && authorization.status === "requested" ? (
                        <div className="mt-2 flex flex-wrap gap-1.5">
                          <form action={decideAuthorizationAction}>
                            <input type="hidden" name="authorizationId" value={authorization.id} />
                            <input type="hidden" name="decision" value="approved" />
                            <Button type="submit" size="sm">Approuver</Button>
                          </form>
                          <form action={decideAuthorizationAction}>
                            <input type="hidden" name="authorizationId" value={authorization.id} />
                            <input type="hidden" name="decision" value="rejected" />
                            <Button type="submit" size="sm" variant="secondary">Refuser</Button>
                          </form>
                        </div>
                      ) : null}
                      {canApproveAuthorization && authorization.status === "active" ? (
                        <form action={restoreAuthorizationAction} className="mt-2 space-y-1.5">
                          <input type="hidden" name="authorizationId" value={authorization.id} />
                          <input name="restorationProof" required placeholder="Preuve de remise en service *" className="h-8 w-full rounded-lg border border-line bg-white px-2 text-[11px]" />
                          <Button type="submit" size="sm" variant="secondary">Remettre en service</Button>
                        </form>
                      ) : null}
                    </li>
                  ))}
                </ul>
              )}

              {canExecute || canManageWorkOrder ? (
                <details className="mt-3 rounded-lg border border-line bg-navy-50/40 p-3">
                  <summary className="cursor-pointer text-xs font-bold text-navy-900">Demander une autorisation</summary>
                  <form action={requestAuthorizationAction} className="mt-3 space-y-2">
                    <input type="hidden" name="workOrderId" value={workOrder.id} />
                    <select name="operationType" required className="h-9 w-full rounded-lg border border-line bg-white px-2 text-xs">
                      <option value="">Type d&apos;opération *</option>
                      {Object.entries(AUTHORIZATION_OPERATION_LABELS).map(([value, label]) => (
                        <option key={value} value={value}>{label}</option>
                      ))}
                    </select>
                    <select name="equipmentId" className="h-9 w-full rounded-lg border border-line bg-white px-2 text-xs">
                      <option value="">Équipement (optionnel)</option>
                      {siteEquipment.map((item) => (
                        <option key={item.id} value={item.id}>{item.internalRef}</option>
                      ))}
                    </select>
                    <textarea name="justification" required rows={2} placeholder="Justification *" className="w-full rounded-lg border border-line bg-white px-2 py-1.5 text-xs" />
                    <textarea name="compensatingMeasures" required rows={2} placeholder="Mesures compensatoires *" className="w-full rounded-lg border border-line bg-white px-2 py-1.5 text-xs" />
                    <div className="grid grid-cols-2 gap-2">
                      <input name="startsAt" type="datetime-local" required className="h-9 rounded-lg border border-line bg-white px-2 text-[11px]" />
                      <input name="endsAt" type="datetime-local" required className="h-9 rounded-lg border border-line bg-white px-2 text-[11px]" />
                    </div>
                    <Button type="submit" size="sm">Envoyer la demande</Button>
                  </form>
                </details>
              ) : null}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle description="Levée obligatoire avant clôture.">
                Points d&apos;arrêt
              </CardTitle>
              <Badge tone={blockingStopPoints.length > 0 ? "danger" : "neutral"}>
                {blockingStopPoints.length}
              </Badge>
            </CardHeader>
            <CardContent className="pt-3">
              {stopPointDetails.length === 0 ? (
                <p className="text-sm text-muted">Aucun point d&apos;arrêt.</p>
              ) : (
                <ul className="space-y-2">
                  {stopPointDetails.map((point) => (
                    <li key={point.id} className="rounded-lg border border-line px-3 py-2.5">
                      <p className="text-sm font-semibold text-navy-950">{point.label}</p>
                      <div className="mt-1.5 flex flex-wrap items-center gap-2">
                        <StatusBadge kind="stop-point" value={point.status} />
                        {point.blocking ? <Badge tone="warning">Bloquant</Badge> : null}
                      </div>
                      {point.status === "released" ? (
                        <p className="mt-1.5 text-[10px] leading-4 text-success-700">
                          Levé par {point.releasedByName ?? "—"} le {formatDateTime(point.releasedAt)} — {point.proof}
                        </p>
                      ) : null}
                      {point.status === "pending" && (canManageWorkOrder || canApproveAuthorization) ? (
                        <form action={releaseStopPointAction} className="mt-2 flex flex-wrap gap-1.5">
                          <input type="hidden" name="stopPointId" value={point.id} />
                          <input type="hidden" name="workOrderId" value={workOrder.id} />
                          <input name="proof" required placeholder="Preuve de levée *" className="h-8 min-w-40 flex-1 rounded-lg border border-line bg-white px-2 text-[11px]" />
                          <Button type="submit" size="sm" variant="secondary">Lever</Button>
                        </form>
                      ) : null}
                    </li>
                  ))}
                </ul>
              )}

              {canManageWorkOrder ? (
                <form action={createStopPointAction} className="mt-3 space-y-1.5 border-t border-line pt-3">
                  <input type="hidden" name="workOrderId" value={workOrder.id} />
                  <input name="label" required placeholder="Nouveau point d'arrêt *" className="h-9 w-full rounded-lg border border-line bg-white px-2 text-xs" />
                  <select name="authorizationId" className="h-9 w-full rounded-lg border border-line bg-white px-2 text-xs">
                    <option value="">Autorisation associée (optionnel)</option>
                    {authorizations.map((authorization) => (
                      <option key={authorization.id} value={authorization.id}>
                        {labelFor(AUTHORIZATION_OPERATION_LABELS, authorization.operationType)}
                      </option>
                    ))}
                  </select>
                  <Button type="submit" size="sm" variant="secondary">Ajouter le point d&apos;arrêt</Button>
                </form>
              ) : null}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle description="Périmètre de ce prototype.">Exécution terrain</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 text-xs leading-5 text-muted">
              <p className="flex items-start gap-2">
                <ListChecks className="mt-0.5 size-4 shrink-0 text-brand-600" aria-hidden="true" />
                Les checklists, mesures et photos sont saisissables depuis l&apos;espace d&apos;exécution.
              </p>
              <p className="flex items-start gap-2">
                <ClipboardCheck className="mt-0.5 size-4 shrink-0 text-brand-600" aria-hidden="true" />
                La validation multi-niveaux, les signatures simples et la clôture sont disponibles
                dans la section Validation et restitution.
              </p>
              {canExecute ? (
                <LinkButton href={`/work-orders/${workOrder.id}/execute`} size="sm" variant="secondary">
                  Ouvrir l&apos;exécution
                </LinkButton>
              ) : null}
            </CardContent>
          </Card>
        </div>
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-line bg-surface px-5 py-4 text-xs text-muted">
        <span className="inline-flex items-center gap-1.5">
          <CalendarDays className="size-3.5 text-brand-600" aria-hidden="true" />
          Dernière mise à jour : {formatDateTime(workOrder.updatedAt)}
        </span>
        <span className="inline-flex items-center gap-1.5">
          <DoorOpen className="size-3.5 text-brand-600" aria-hidden="true" />
          {workOrder.siteName}
        </span>
        <span className="inline-flex items-center gap-1.5 text-danger-600">
          <Flame className="size-3.5" aria-hidden="true" />
          Données fictives
        </span>
      </div>

      <div className="mt-4">
        <LinkButton href="/work-orders" variant="secondary" size="sm">
          Retour à la liste
        </LinkButton>
      </div>
    </>
  );
}

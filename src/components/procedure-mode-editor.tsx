import { Plus, Trash2 } from "lucide-react";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  InlineNotice,
} from "@/components/ui";
import {
  PROCEDURE_PHASE_LABELS,
  PROCEDURE_RESOURCE_TYPE_LABELS,
  PRIORITY_LABELS,
  RISK_PROBABILITY_LABELS,
  SAFETY_MEASURE_TYPE_LABELS,
  labelFor,
} from "@/lib/labels";
import {
  addProcedurePhaseAction,
  addProcedureResourceAction,
  addProcedureRiskAction,
  addProcedureSafetyMeasureAction,
  deleteProcedurePhaseAction,
  deleteProcedureResourceAction,
  deleteProcedureRiskAction,
  deleteProcedureSafetyMeasureAction,
  updateProcedureModeContentAction,
  updateProcedurePhaseAction,
  updateProcedureResourceAction,
  updateProcedureRiskAction,
  updateProcedureSafetyMeasureAction,
} from "@/server/actions/procedure-modes";
import type { ProcedureVersionDetail } from "@/server/services/procedures";

const fieldClass =
  "h-10 w-full rounded-lg border border-line bg-white px-3 text-sm";
const textareaClass =
  "w-full rounded-lg border border-line bg-white px-3 py-2 text-sm";

function PhaseOptions({ phases }: { phases: ProcedureVersionDetail["phases"] }) {
  return (
    <>
      <option value="">Phase non spécifiée</option>
      {phases.map((phase) => (
        <option key={phase.id} value={phase.id}>
          {labelFor(PROCEDURE_PHASE_LABELS, phase.phase)} — {phase.title}
        </option>
      ))}
    </>
  );
}

export function ProcedureModeEditor({ detail }: { detail: ProcedureVersionDetail }) {
  const { version, phases, risks, safetyMeasures, resources } = detail;

  return (
    <div className="space-y-4">
      <InlineNotice tone="warning" title="Version modifiable">
        Toute modification reste dans le brouillon ou la version à corriger. Une version publiée
        reste immuable.
      </InlineNotice>

      <Card>
        <CardHeader>
          <CardTitle description="Objectif, périmètre, prérequis et conditions de sécurité.">
            Cadrage du mode opératoire
          </CardTitle>
        </CardHeader>
        <CardContent>
          <form action={updateProcedureModeContentAction} className="space-y-3">
            <input type="hidden" name="versionId" value={version.id} />
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="text-xs font-semibold text-navy-900">
                Objectif
                <textarea
                  name="objective"
                  rows={2}
                  defaultValue={version.objective ?? ""}
                  className={`mt-1 ${textareaClass}`}
                />
              </label>
              <label className="text-xs font-semibold text-navy-900">
                Périmètre
                <textarea
                  name="scope"
                  rows={2}
                  defaultValue={version.scope ?? ""}
                  className={`mt-1 ${textareaClass}`}
                />
              </label>
              <label className="text-xs font-semibold text-navy-900">
                Type d&apos;installation
                <input
                  name="installationType"
                  defaultValue={version.installationType ?? ""}
                  className={`mt-1 ${fieldClass}`}
                />
              </label>
              <label className="text-xs font-semibold text-navy-900">
                Motif de révision
                <input
                  name="changeReason"
                  defaultValue={version.changeReason ?? ""}
                  className={`mt-1 ${fieldClass}`}
                />
              </label>
              <label className="text-xs font-semibold text-navy-900">
                Prérequis
                <textarea
                  name="prerequisites"
                  rows={2}
                  defaultValue={version.prerequisites ?? ""}
                  className={`mt-1 ${textareaClass}`}
                />
              </label>
              <label className="text-xs font-semibold text-navy-900">
                Conditions de mise en sécurité
                <textarea
                  name="safetyConditions"
                  rows={2}
                  defaultValue={version.safetyConditions ?? ""}
                  className={`mt-1 ${textareaClass}`}
                />
              </label>
              <label className="text-xs font-semibold text-navy-900">
                Conditions de remise en service
                <textarea
                  name="returnToServiceConditions"
                  rows={2}
                  defaultValue={version.returnToServiceConditions ?? ""}
                  className={`mt-1 ${textareaClass}`}
                />
              </label>
              <label className="text-xs font-semibold text-navy-900">
                Gestion des anomalies
                <textarea
                  name="anomalyManagement"
                  rows={2}
                  defaultValue={version.anomalyManagement ?? ""}
                  className={`mt-1 ${textareaClass}`}
                />
              </label>
            </div>
            <Button type="submit" size="sm">
              Enregistrer le cadrage
            </Button>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle description="Préparation, sécurité, exécution, contrôle et remise en service.">
            Phases
          </CardTitle>
          <Badge tone="neutral">{phases.length}</Badge>
        </CardHeader>
        <CardContent className="space-y-3 pt-3">
          {phases.map((phase) => (
            <div key={phase.id} className="rounded-lg border border-line p-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-sm font-semibold text-navy-950">
                  {phase.position}. {labelFor(PROCEDURE_PHASE_LABELS, phase.phase)} — {phase.title}
                </p>
              </div>
              <details className="mt-2">
                <summary className="cursor-pointer text-xs font-bold text-navy-900">
                  Modifier la phase
                </summary>
                <form action={updateProcedurePhaseAction} className="mt-2 space-y-2">
                  <input type="hidden" name="versionId" value={version.id} />
                  <input type="hidden" name="phaseId" value={phase.id} />
                  <select name="phase" defaultValue={phase.phase} className={fieldClass}>
                    {Object.entries(PROCEDURE_PHASE_LABELS).map(([value, label]) => (
                      <option key={value} value={value}>
                        {label}
                      </option>
                    ))}
                  </select>
                  <input
                    name="title"
                    required
                    defaultValue={phase.title}
                    className={fieldClass}
                    placeholder="Titre *"
                  />
                  <textarea
                    name="objective"
                    rows={2}
                    defaultValue={phase.objective ?? ""}
                    className={textareaClass}
                    placeholder="Objectif de la phase"
                  />
                  <textarea
                    name="description"
                    rows={2}
                    defaultValue={phase.description ?? ""}
                    className={textareaClass}
                    placeholder="Description"
                  />
                  <Button type="submit" size="sm">
                    Enregistrer la phase
                  </Button>
                </form>
              </details>
              <form action={deleteProcedurePhaseAction} className="mt-2">
                <input type="hidden" name="versionId" value={version.id} />
                <input type="hidden" name="phaseId" value={phase.id} />
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-danger-600 hover:underline"
                >
                  <Trash2 className="size-3.5" aria-hidden="true" />
                  Supprimer la phase
                </button>
              </form>
            </div>
          ))}

          <details className="rounded-lg border border-line bg-navy-50/40 p-3">
            <summary className="cursor-pointer text-xs font-bold text-navy-900">
              <Plus className="mr-1 inline size-3.5" aria-hidden="true" />
              Ajouter une phase
            </summary>
            <form action={addProcedurePhaseAction} className="mt-3 space-y-2">
              <input type="hidden" name="versionId" value={version.id} />
              <select name="phase" required className={fieldClass} defaultValue="preparation">
                {Object.entries(PROCEDURE_PHASE_LABELS).map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
              <input name="title" required className={fieldClass} placeholder="Titre *" />
              <textarea
                name="objective"
                rows={2}
                className={textareaClass}
                placeholder="Objectif de la phase"
              />
              <textarea
                name="description"
                rows={2}
                className={textareaClass}
                placeholder="Description"
              />
              <Button type="submit" size="sm">
                Ajouter la phase
              </Button>
            </form>
          </details>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle description="Dangers, causes, conséquences et mesures de prévention.">
            Analyse des risques
          </CardTitle>
          <Badge tone="danger">{risks.length}</Badge>
        </CardHeader>
        <CardContent className="space-y-3 pt-3">
          {risks.map((risk) => (
            <div key={risk.id} className="rounded-lg border border-line p-3">
              <p className="text-sm font-semibold text-navy-950">
                {risk.position}. {risk.hazard}
              </p>
              <details className="mt-2">
                <summary className="cursor-pointer text-xs font-bold text-navy-900">
                  Modifier le risque
                </summary>
                <form action={updateProcedureRiskAction} className="mt-2 space-y-2">
                  <input type="hidden" name="versionId" value={version.id} />
                  <input type="hidden" name="riskId" value={risk.id} />
                  <select name="phaseId" defaultValue={risk.phaseId ?? ""} className={fieldClass}>
                    <PhaseOptions phases={phases} />
                  </select>
                  <input
                    name="hazard"
                    required
                    defaultValue={risk.hazard}
                    className={fieldClass}
                    placeholder="Danger *"
                  />
                  <textarea
                    name="cause"
                    rows={2}
                    defaultValue={risk.cause ?? ""}
                    className={textareaClass}
                    placeholder="Cause"
                  />
                  <textarea
                    name="consequence"
                    rows={2}
                    defaultValue={risk.consequence ?? ""}
                    className={textareaClass}
                    placeholder="Conséquence"
                  />
                  <div className="grid grid-cols-2 gap-2">
                    <select name="severity" defaultValue={risk.severity} className={fieldClass}>
                      {Object.entries(PRIORITY_LABELS).map(([value, label]) => (
                        <option key={value} value={value}>
                          Gravité {label}
                        </option>
                      ))}
                    </select>
                    <select name="probability" defaultValue={risk.probability} className={fieldClass}>
                      {Object.entries(RISK_PROBABILITY_LABELS).map(([value, label]) => (
                        <option key={value} value={value}>
                          Probabilité {label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <textarea
                    name="prevention"
                    rows={2}
                    defaultValue={risk.prevention ?? ""}
                    className={textareaClass}
                    placeholder="Mesures de prévention"
                  />
                  <textarea
                    name="compensatingMeasure"
                    rows={2}
                    defaultValue={risk.compensatingMeasure ?? ""}
                    className={textareaClass}
                    placeholder="Mesure compensatoire"
                  />
                  <textarea
                    name="residualRisk"
                    rows={2}
                    defaultValue={risk.residualRisk ?? ""}
                    className={textareaClass}
                    placeholder="Risque résiduel"
                  />
                  <input
                    name="sourceDocument"
                    defaultValue={risk.sourceDocument ?? ""}
                    className={fieldClass}
                    placeholder="Document source"
                  />
                  <Button type="submit" size="sm">
                    Enregistrer le risque
                  </Button>
                </form>
              </details>
              <form action={deleteProcedureRiskAction} className="mt-2">
                <input type="hidden" name="versionId" value={version.id} />
                <input type="hidden" name="riskId" value={risk.id} />
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-danger-600 hover:underline"
                >
                  <Trash2 className="size-3.5" aria-hidden="true" />
                  Supprimer le risque
                </button>
              </form>
            </div>
          ))}

          <details className="rounded-lg border border-line bg-navy-50/40 p-3">
            <summary className="cursor-pointer text-xs font-bold text-navy-900">
              <Plus className="mr-1 inline size-3.5" aria-hidden="true" />
              Ajouter un risque
            </summary>
            <form action={addProcedureRiskAction} className="mt-3 space-y-2">
              <input type="hidden" name="versionId" value={version.id} />
              <select name="phaseId" className={fieldClass} defaultValue="">
                <PhaseOptions phases={phases} />
              </select>
              <input name="hazard" required className={fieldClass} placeholder="Danger *" />
              <textarea name="cause" rows={2} className={textareaClass} placeholder="Cause" />
              <textarea
                name="consequence"
                rows={2}
                className={textareaClass}
                placeholder="Conséquence"
              />
              <div className="grid grid-cols-2 gap-2">
                <select name="severity" className={fieldClass} defaultValue="medium">
                  {Object.entries(PRIORITY_LABELS).map(([value, label]) => (
                    <option key={value} value={value}>
                      Gravité {label}
                    </option>
                  ))}
                </select>
                <select name="probability" className={fieldClass} defaultValue="medium">
                  {Object.entries(RISK_PROBABILITY_LABELS).map(([value, label]) => (
                    <option key={value} value={value}>
                      Probabilité {label}
                    </option>
                  ))}
                </select>
              </div>
              <textarea
                name="prevention"
                rows={2}
                className={textareaClass}
                placeholder="Mesures de prévention"
              />
              <textarea
                name="compensatingMeasure"
                rows={2}
                className={textareaClass}
                placeholder="Mesure compensatoire"
              />
              <textarea
                name="residualRisk"
                rows={2}
                className={textareaClass}
                placeholder="Risque résiduel"
              />
              <input name="sourceDocument" className={fieldClass} placeholder="Document source" />
              <Button type="submit" size="sm">
                Ajouter le risque
              </Button>
            </form>
          </details>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle description="Consignations, neutralisations, compensations et vérifications.">
            Mise en sécurité
          </CardTitle>
          <Badge tone="warning">{safetyMeasures.length}</Badge>
        </CardHeader>
        <CardContent className="space-y-3 pt-3">
          {safetyMeasures.map((measure) => (
            <div key={measure.id} className="rounded-lg border border-line p-3">
              <p className="text-sm font-semibold text-navy-950">
                {measure.position}. {labelFor(SAFETY_MEASURE_TYPE_LABELS, measure.measureType)}
              </p>
              <details className="mt-2">
                <summary className="cursor-pointer text-xs font-bold text-navy-900">
                  Modifier la mesure
                </summary>
                <form action={updateProcedureSafetyMeasureAction} className="mt-2 space-y-2">
                  <input type="hidden" name="versionId" value={version.id} />
                  <input type="hidden" name="measureId" value={measure.id} />
                  <select name="phaseId" defaultValue={measure.phaseId ?? ""} className={fieldClass}>
                    <PhaseOptions phases={phases} />
                  </select>
                  <select
                    name="measureType"
                    defaultValue={measure.measureType}
                    className={fieldClass}
                  >
                    {Object.entries(SAFETY_MEASURE_TYPE_LABELS).map(([value, label]) => (
                      <option key={value} value={value}>
                        {label}
                      </option>
                    ))}
                  </select>
                  <textarea
                    name="description"
                    required
                    rows={2}
                    defaultValue={measure.description}
                    className={textareaClass}
                    placeholder="Description *"
                  />
                  <label className="inline-flex items-center gap-1.5 text-xs text-navy-800">
                    <input
                      type="checkbox"
                      name="requiresAuthorization"
                      defaultChecked={measure.requiresAuthorization}
                    />
                    Autorisation requise
                  </label>
                  <textarea
                    name="verification"
                    rows={2}
                    defaultValue={measure.verification ?? ""}
                    className={textareaClass}
                    placeholder="Vérification"
                  />
                  <textarea
                    name="restoration"
                    rows={2}
                    defaultValue={measure.restoration ?? ""}
                    className={textareaClass}
                    placeholder="Remise en service"
                  />
                  <Button type="submit" size="sm">
                    Enregistrer la mesure
                  </Button>
                </form>
              </details>
              <form action={deleteProcedureSafetyMeasureAction} className="mt-2">
                <input type="hidden" name="versionId" value={version.id} />
                <input type="hidden" name="measureId" value={measure.id} />
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-danger-600 hover:underline"
                >
                  <Trash2 className="size-3.5" aria-hidden="true" />
                  Supprimer la mesure
                </button>
              </form>
            </div>
          ))}

          <details className="rounded-lg border border-line bg-navy-50/40 p-3">
            <summary className="cursor-pointer text-xs font-bold text-navy-900">
              <Plus className="mr-1 inline size-3.5" aria-hidden="true" />
              Ajouter une mesure de sécurité
            </summary>
            <form action={addProcedureSafetyMeasureAction} className="mt-3 space-y-2">
              <input type="hidden" name="versionId" value={version.id} />
              <select name="phaseId" className={fieldClass} defaultValue="">
                <PhaseOptions phases={phases} />
              </select>
              <select name="measureType" className={fieldClass} defaultValue="verification">
                {Object.entries(SAFETY_MEASURE_TYPE_LABELS).map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
              <textarea
                name="description"
                required
                rows={2}
                className={textareaClass}
                placeholder="Description *"
              />
              <label className="inline-flex items-center gap-1.5 text-xs text-navy-800">
                <input type="checkbox" name="requiresAuthorization" defaultChecked />
                Autorisation requise
              </label>
              <textarea
                name="verification"
                rows={2}
                className={textareaClass}
                placeholder="Vérification"
              />
              <textarea
                name="restoration"
                rows={2}
                className={textareaClass}
                placeholder="Remise en service"
              />
              <Button type="submit" size="sm">
                Ajouter la mesure
              </Button>
            </form>
          </details>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle description="Outillage, EPI, compétences, habilitations et documents.">
            Ressources et prérequis
          </CardTitle>
          <Badge tone="neutral">{resources.length}</Badge>
        </CardHeader>
        <CardContent className="space-y-3 pt-3">
          {resources.map((resource) => (
            <div key={resource.id} className="rounded-lg border border-line p-3">
              <p className="text-sm font-semibold text-navy-950">
                {labelFor(PROCEDURE_RESOURCE_TYPE_LABELS, resource.resourceType)} — {resource.label}
              </p>
              <details className="mt-2">
                <summary className="cursor-pointer text-xs font-bold text-navy-900">
                  Modifier la ressource
                </summary>
                <form action={updateProcedureResourceAction} className="mt-2 space-y-2">
                  <input type="hidden" name="versionId" value={version.id} />
                  <input type="hidden" name="resourceId" value={resource.id} />
                  <select
                    name="resourceType"
                    defaultValue={resource.resourceType}
                    className={fieldClass}
                  >
                    {Object.entries(PROCEDURE_RESOURCE_TYPE_LABELS).map(([value, label]) => (
                      <option key={value} value={value}>
                        {label}
                      </option>
                    ))}
                  </select>
                  <input
                    name="label"
                    required
                    defaultValue={resource.label}
                    className={fieldClass}
                    placeholder="Libellé *"
                  />
                  <input
                    name="reference"
                    defaultValue={resource.reference ?? ""}
                    className={fieldClass}
                    placeholder="Référence"
                  />
                  <label className="inline-flex items-center gap-1.5 text-xs text-navy-800">
                    <input
                      type="checkbox"
                      name="mandatory"
                      defaultChecked={resource.mandatory}
                    />
                    Obligatoire
                  </label>
                  <textarea
                    name="notes"
                    rows={2}
                    defaultValue={resource.notes ?? ""}
                    className={textareaClass}
                    placeholder="Notes"
                  />
                  <Button type="submit" size="sm">
                    Enregistrer la ressource
                  </Button>
                </form>
              </details>
              <form action={deleteProcedureResourceAction} className="mt-2">
                <input type="hidden" name="versionId" value={version.id} />
                <input type="hidden" name="resourceId" value={resource.id} />
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-danger-600 hover:underline"
                >
                  <Trash2 className="size-3.5" aria-hidden="true" />
                  Supprimer la ressource
                </button>
              </form>
            </div>
          ))}

          <details className="rounded-lg border border-line bg-navy-50/40 p-3">
            <summary className="cursor-pointer text-xs font-bold text-navy-900">
              <Plus className="mr-1 inline size-3.5" aria-hidden="true" />
              Ajouter une ressource
            </summary>
            <form action={addProcedureResourceAction} className="mt-3 space-y-2">
              <input type="hidden" name="versionId" value={version.id} />
              <select name="resourceType" className={fieldClass} defaultValue="document">
                {Object.entries(PROCEDURE_RESOURCE_TYPE_LABELS).map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
              <input name="label" required className={fieldClass} placeholder="Libellé *" />
              <input name="reference" className={fieldClass} placeholder="Référence" />
              <label className="inline-flex items-center gap-1.5 text-xs text-navy-800">
                <input type="checkbox" name="mandatory" defaultChecked />
                Obligatoire
              </label>
              <textarea name="notes" rows={2} className={textareaClass} placeholder="Notes" />
              <Button type="submit" size="sm">
                Ajouter la ressource
              </Button>
            </form>
          </details>
        </CardContent>
      </Card>
    </div>
  );
}

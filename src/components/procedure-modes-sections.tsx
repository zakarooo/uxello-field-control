import { Boxes, ClipboardList, ShieldCheck, Wrench } from "lucide-react";
import {
  Badge,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  DefinitionItem,
} from "@/components/ui";
import {
  PRIORITY_LABELS,
  PROCEDURE_PHASE_LABELS,
  PROCEDURE_RESOURCE_TYPE_LABELS,
  PROCEDURE_REVIEW_DECISION_LABELS,
  PROCEDURE_REVIEW_LEVEL_LABELS,
  PROCEDURE_STEP_KIND_LABELS,
  RISK_PROBABILITY_LABELS,
  SAFETY_MEASURE_TYPE_LABELS,
  formatDateTime,
  labelFor,
} from "@/lib/labels";
import type { ProcedureVersionDetail } from "@/server/services/procedures";

function toneForDecision(decision: string): "success" | "danger" {
  return decision === "approved" ? "success" : "danger";
}

export function ProcedureModeSections({ detail }: { detail: ProcedureVersionDetail }) {
  const { version, phases, risks, safetyMeasures, resources, reviews, steps } = detail;
  const stepsByPhase = new Map<string, typeof steps>();
  for (const step of steps) {
    if (!step.phaseId) continue;
    const list = stepsByPhase.get(step.phaseId) ?? [];
    list.push(step);
    stepsByPhase.set(step.phaseId, list);
  }

  const hasNarrative = [
    version.objective,
    version.scope,
    version.installationType,
    version.prerequisites,
    version.safetyConditions,
    version.returnToServiceConditions,
    version.anomalyManagement,
    version.changeReason,
    version.technicalDomainLabel,
  ].some(Boolean);

  if (
    !hasNarrative &&
    phases.length === 0 &&
    risks.length === 0 &&
    safetyMeasures.length === 0 &&
    resources.length === 0 &&
    reviews.length === 0
  ) {
    return null;
  }

  return (
    <div className="space-y-4">
      {hasNarrative ? (
        <Card>
          <CardHeader>
            <CardTitle description="Cadrage professionnel du mode opératoire.">
              Cadrage et périmètre
            </CardTitle>
            <ClipboardList className="size-5 text-brand-600" aria-hidden="true" />
          </CardHeader>
          <CardContent>
            <dl className="grid gap-4 sm:grid-cols-2">
              <DefinitionItem label="Domaine technique">
                {version.technicalDomainLabel ?? "—"}
              </DefinitionItem>
              <DefinitionItem label="Type d'installation">
                {version.installationType ?? "—"}
              </DefinitionItem>
              <DefinitionItem label="Objectif">{version.objective ?? "—"}</DefinitionItem>
              <DefinitionItem label="Périmètre">{version.scope ?? "—"}</DefinitionItem>
              <DefinitionItem label="Prérequis">{version.prerequisites ?? "—"}</DefinitionItem>
              <DefinitionItem label="Conditions de mise en sécurité">
                {version.safetyConditions ?? "—"}
              </DefinitionItem>
              <DefinitionItem label="Conditions de remise en service">
                {version.returnToServiceConditions ?? "—"}
              </DefinitionItem>
              <DefinitionItem label="Gestion des anomalies">
                {version.anomalyManagement ?? "—"}
              </DefinitionItem>
              <DefinitionItem label="Motif de révision">{version.changeReason ?? "—"}</DefinitionItem>
            </dl>
          </CardContent>
        </Card>
      ) : null}

      {phases.length > 0 ? (
        <Card>
          <CardHeader>
            <CardTitle description="Préparation, sécurité, exécution, contrôle et remise en service.">
              Phases du mode opératoire
            </CardTitle>
            <Badge tone="neutral">{phases.length}</Badge>
          </CardHeader>
          <CardContent className="space-y-3 pt-3">
            {phases.map((phase) => {
              const phaseSteps = stepsByPhase.get(phase.id) ?? [];
              return (
                <div key={phase.id} className="rounded-lg border border-line p-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-sm font-semibold text-navy-950">
                      {phase.position}. {labelFor(PROCEDURE_PHASE_LABELS, phase.phase)} — {phase.title}
                    </p>
                    <Badge tone="info">{phaseSteps.length} étape(s)</Badge>
                  </div>
                  {phase.objective ? (
                    <p className="mt-1 text-xs font-medium text-navy-700">{phase.objective}</p>
                  ) : null}
                  {phase.description ? (
                    <p className="mt-1 text-xs leading-5 text-muted">{phase.description}</p>
                  ) : null}
                  {phaseSteps.length > 0 ? (
                    <ul className="mt-2 space-y-1">
                      {phaseSteps.map((step) => (
                        <li key={step.id} className="flex flex-wrap items-center gap-1.5 text-xs text-navy-800">
                          <span className="font-mono text-[10px] text-muted">{step.position}.</span>
                          {step.title}
                          <Badge tone="neutral">
                            {labelFor(PROCEDURE_STEP_KIND_LABELS, step.stepKind)}
                          </Badge>
                          {step.isHoldPoint ? <Badge tone="warning">Point d&apos;arrêt</Badge> : null}
                          {step.isMandatory ? <Badge tone="warning">Obligatoire</Badge> : null}
                        </li>
                      ))}
                    </ul>
                  ) : null}
                </div>
              );
            })}
          </CardContent>
        </Card>
      ) : null}

      {risks.length > 0 ? (
        <Card>
          <CardHeader>
            <CardTitle description="Analyse préalable des risques et interactions.">
              Analyse des risques
            </CardTitle>
            <Badge tone="danger">{risks.length}</Badge>
          </CardHeader>
          <CardContent className="space-y-3 pt-3">
            {risks.map((risk) => (
              <div key={risk.id} className="rounded-lg border border-line p-3">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <p className="text-sm font-semibold text-navy-950">
                    {risk.position}. {risk.hazard}
                  </p>
                  <div className="flex flex-wrap gap-1">
                    <Badge tone={risk.severity === "critical" ? "danger" : "warning"}>
                      Gravité {labelFor(PRIORITY_LABELS, risk.severity)}
                    </Badge>
                    <Badge tone="neutral">
                      Probabilité {labelFor(RISK_PROBABILITY_LABELS, risk.probability)}
                    </Badge>
                    {risk.equipmentRef ? <Badge tone="info">{risk.equipmentRef}</Badge> : null}
                  </div>
                </div>
                {risk.cause ? <p className="mt-1 text-xs text-muted">Cause : {risk.cause}</p> : null}
                {risk.consequence ? (
                  <p className="mt-1 text-xs text-muted">Conséquence : {risk.consequence}</p>
                ) : null}
                {risk.prevention ? (
                  <p className="mt-1 text-xs leading-5 text-navy-800">
                    <span className="font-semibold">Prévention :</span> {risk.prevention}
                  </p>
                ) : null}
                {risk.compensatingMeasure ? (
                  <p className="mt-1 text-xs leading-5 text-navy-800">
                    <span className="font-semibold">Mesure compensatoire :</span>{" "}
                    {risk.compensatingMeasure}
                  </p>
                ) : null}
                {risk.residualRisk ? (
                  <p className="mt-1 text-xs leading-5 text-navy-800">
                    <span className="font-semibold">Risque résiduel :</span> {risk.residualRisk}
                  </p>
                ) : null}
                {risk.sourceDocument ? (
                  <p className="mt-1 text-[10px] text-muted">Source : {risk.sourceDocument}</p>
                ) : null}
              </div>
            ))}
          </CardContent>
        </Card>
      ) : null}

      {safetyMeasures.length > 0 ? (
        <Card>
          <CardHeader>
            <CardTitle description="Consignations, neutralisations et compensations encadrées.">
              Mise en sécurité
            </CardTitle>
            <ShieldCheck className="size-5 text-warning-600" aria-hidden="true" />
          </CardHeader>
          <CardContent className="space-y-3 pt-3">
            {safetyMeasures.map((measure) => (
              <div key={measure.id} className="rounded-lg border border-line p-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-sm font-semibold text-navy-950">
                    {measure.position}. {labelFor(SAFETY_MEASURE_TYPE_LABELS, measure.measureType)}
                  </p>
                  {measure.requiresAuthorization ? (
                    <Badge tone="warning">Autorisation requise</Badge>
                  ) : null}
                </div>
                <p className="mt-1 text-xs leading-5 text-navy-800">{measure.description}</p>
                {measure.verification ? (
                  <p className="mt-1 text-xs text-muted">Vérification : {measure.verification}</p>
                ) : null}
                {measure.restoration ? (
                  <p className="mt-1 text-xs text-muted">Remise en service : {measure.restoration}</p>
                ) : null}
              </div>
            ))}
          </CardContent>
        </Card>
      ) : null}

      {resources.length > 0 ? (
        <Card>
          <CardHeader>
            <CardTitle description="Outillage, EPI, compétences, habilitations et documents.">
              Ressources et prérequis
            </CardTitle>
            <Wrench className="size-5 text-brand-600" aria-hidden="true" />
          </CardHeader>
          <CardContent className="pt-3">
            <ul className="space-y-2">
              {resources.map((resource) => (
                <li key={resource.id} className="flex flex-wrap items-center gap-2 text-xs text-navy-800">
                  <Badge tone="neutral">
                    {labelFor(PROCEDURE_RESOURCE_TYPE_LABELS, resource.resourceType)}
                  </Badge>
                  <span className="font-semibold">{resource.label}</span>
                  {resource.reference ? <span className="text-muted">({resource.reference})</span> : null}
                  {resource.mandatory ? <Badge tone="warning">Obligatoire</Badge> : null}
                  {resource.notes ? <span className="text-muted">— {resource.notes}</span> : null}
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      ) : null}

      {reviews.length > 0 ? (
        <Card>
          <CardHeader>
            <CardTitle description="Décisions de revue technique et QSE.">
              Revue et validation
            </CardTitle>
            <Boxes className="size-5 text-brand-600" aria-hidden="true" />
          </CardHeader>
          <CardContent className="space-y-3 pt-3">
            {reviews.map((review) => (
              <div key={review.id} className="rounded-lg border border-line p-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-sm font-semibold text-navy-950">
                    {labelFor(PROCEDURE_REVIEW_LEVEL_LABELS, review.level)} — cycle{" "}
                    {review.reviewCycle}
                  </p>
                  <Badge tone={toneForDecision(review.decision)}>
                    {labelFor(PROCEDURE_REVIEW_DECISION_LABELS, review.decision)}
                  </Badge>
                </div>
                <p className="mt-1 text-xs text-muted">
                  {review.reviewerName ?? "Validateur inconnu"} · {formatDateTime(review.decidedAt)}
                </p>
                {review.comment ? (
                  <p className="mt-1 text-xs leading-5 text-navy-800">{review.comment}</p>
                ) : null}
              </div>
            ))}
          </CardContent>
        </Card>
      ) : null}
    </div>
  );
}

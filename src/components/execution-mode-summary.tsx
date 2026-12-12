import {
  Badge,
  InlineNotice,
} from "@/components/ui";
import {
  PRIORITY_LABELS,
  PROCEDURE_PHASE_LABELS,
  RISK_PROBABILITY_LABELS,
  SAFETY_MEASURE_TYPE_LABELS,
  labelFor,
} from "@/lib/labels";
import type { ExecutionModeOperatoire } from "@/server/services/execution";

export function ExecutionModeSummary({ mode }: { mode: ExecutionModeOperatoire }) {
  return (
    <div className="rounded-lg border border-line bg-navy-50/40 p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs font-bold uppercase tracking-wide text-navy-900">
          Mode opératoire applicable
        </p>
        {mode.installationType ? (
          <Badge tone="neutral">{mode.installationType}</Badge>
        ) : null}
      </div>

      {mode.objective ? (
        <p className="mt-2 text-xs leading-5 text-navy-800">{mode.objective}</p>
      ) : null}
      {mode.scope ? (
        <p className="mt-1 text-[11px] leading-4 text-muted">Périmètre : {mode.scope}</p>
      ) : null}

      {mode.safetyConditions ? (
        <div className="mt-2">
          <InlineNotice tone="warning" title="Conditions de mise en sécurité">
            {mode.safetyConditions}
          </InlineNotice>
        </div>
      ) : null}

      {mode.phases.length > 0 ? (
        <div className="mt-2 flex flex-wrap gap-1">
          {mode.phases.map((phase) => (
            <Badge key={phase.id} tone="info">
              {phase.position}. {labelFor(PROCEDURE_PHASE_LABELS, phase.phase)}
            </Badge>
          ))}
        </div>
      ) : null}

      {mode.risks.length > 0 ? (
        <details className="mt-2">
          <summary className="cursor-pointer text-xs font-bold text-danger-700">
            Analyse des risques ({mode.risks.length})
          </summary>
          <ul className="mt-2 space-y-1.5">
            {mode.risks.map((risk) => (
              <li key={risk.id} className="text-xs leading-5 text-navy-800">
                <span className="font-semibold">{risk.position}. {risk.hazard}</span>
                {" — "}
                gravité {labelFor(PRIORITY_LABELS, risk.severity)} · probabilité{" "}
                {labelFor(RISK_PROBABILITY_LABELS, risk.probability)}
                {risk.prevention ? (
                  <span className="block text-[11px] text-muted">Prévention : {risk.prevention}</span>
                ) : null}
              </li>
            ))}
          </ul>
        </details>
      ) : null}

      {mode.safetyMeasures.length > 0 ? (
        <details className="mt-2" open>
          <summary className="cursor-pointer text-xs font-bold text-warning-700">
            Mise en sécurité ({mode.safetyMeasures.length})
          </summary>
          <ul className="mt-2 space-y-1.5">
            {mode.safetyMeasures.map((measure) => (
              <li key={measure.id} className="text-xs leading-5 text-navy-800">
                <span className="font-semibold">
                  {measure.position}. {labelFor(SAFETY_MEASURE_TYPE_LABELS, measure.measureType)}
                </span>
                {" — "}
                {measure.description}
                {measure.requiresAuthorization ? (
                  <Badge tone="warning">Autorisation requise</Badge>
                ) : null}
                {measure.verification ? (
                  <span className="block text-[11px] text-muted">
                    Vérification : {measure.verification}
                  </span>
                ) : null}
                {measure.restoration ? (
                  <span className="block text-[11px] text-muted">
                    Remise en service : {measure.restoration}
                  </span>
                ) : null}
              </li>
            ))}
          </ul>
        </details>
      ) : null}

      {mode.returnToServiceConditions ? (
        <p className="mt-2 text-[11px] leading-4 text-muted">
          Remise en service : {mode.returnToServiceConditions}
        </p>
      ) : null}
    </div>
  );
}

import { CHECKLIST_RESULT_LABELS, EQUIPMENT_STATUS_LABELS } from "@/lib/labels";
import { parseConditionRule } from "@/lib/checklist-rules";

export function StepRulesFields({
  conditionRule,
  conditionLabel,
  commentTemplates,
}: {
  conditionRule?: unknown;
  conditionLabel?: string | null;
  commentTemplates?: Record<string, string> | null;
}) {
  const rule = parseConditionRule(conditionRule);
  const conditionType = rule.type;
  const stepPosition = rule.type === "previous_result" ? rule.stepPosition : "";
  const expectedResult = rule.type === "previous_result" ? rule.value : "non_conforme";
  const equipmentStatus = rule.type === "equipment_status" ? rule.value : "degraded";

  return (
    <details className="rounded-lg border border-line bg-navy-50/40 p-3">
      <summary className="cursor-pointer text-xs font-bold text-navy-900">
        Règle conditionnelle et commentaires proposés
      </summary>
      <div className="mt-3 space-y-2">
        <div>
          <label htmlFor="conditionType" className="mb-1 block text-[10px] font-semibold text-navy-800">
            Applicabilité
          </label>
          <select
            id="conditionType"
            name="conditionType"
            defaultValue={conditionType}
            className="h-9 w-full rounded-lg border border-line bg-white px-2 text-xs"
          >
            <option value="always">Toujours applicable</option>
            <option value="previous_result">Selon le résultat d&apos;un contrôle précédent</option>
            <option value="equipment_status">Selon l&apos;état de l&apos;équipement</option>
          </select>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <div>
            <label htmlFor="conditionStepPosition" className="mb-1 block text-[10px] font-semibold text-navy-800">
              Contrôle précédent (n°)
            </label>
            <input
              id="conditionStepPosition"
              name="conditionStepPosition"
              type="number"
              min="1"
              defaultValue={stepPosition}
              className="h-9 w-full rounded-lg border border-line bg-white px-2 text-xs"
              placeholder="Ex. 1"
            />
          </div>
          <div>
            <label htmlFor="conditionResult" className="mb-1 block text-[10px] font-semibold text-navy-800">
              Résultat attendu
            </label>
            <select
              id="conditionResult"
              name="conditionResult"
              defaultValue={expectedResult}
              className="h-9 w-full rounded-lg border border-line bg-white px-2 text-xs"
            >
              {Object.entries(CHECKLIST_RESULT_LABELS).map(([value, label]) => (
                <option key={value} value={value}>{label}</option>
              ))}
            </select>
          </div>
        </div>
        <div>
          <label htmlFor="conditionEquipmentStatus" className="mb-1 block text-[10px] font-semibold text-navy-800">
            État d&apos;équipement attendu
          </label>
          <select
            id="conditionEquipmentStatus"
            name="conditionEquipmentStatus"
            defaultValue={equipmentStatus}
            className="h-9 w-full rounded-lg border border-line bg-white px-2 text-xs"
          >
            {Object.entries(EQUIPMENT_STATUS_LABELS).map(([value, label]) => (
              <option key={value} value={value}>{label}</option>
            ))}
          </select>
        </div>
        <input
          name="conditionLabel"
          defaultValue={conditionLabel ?? ""}
          placeholder="Libellé de la règle (ex. si défaut détecté)"
          className="h-9 w-full rounded-lg border border-line bg-white px-2 text-xs"
        />
        <div className="space-y-1.5 border-t border-line pt-2">
          <p className="text-[10px] font-bold uppercase tracking-wide text-muted">Commentaires proposés</p>
          {[
            ["commentConforme", "Conforme", "conforme"],
            ["commentNonConforme", "Non conforme", "non_conforme"],
            ["commentNonApplicable", "Non applicable", "non_applicable"],
            ["commentNonTeste", "Non testé", "non_teste"],
          ].map(([name, label, key]) => (
            <input
              key={name}
              name={name}
              defaultValue={commentTemplates?.[key] ?? ""}
              placeholder={`${label} — utilise {label} et {ref}`}
              className="h-9 w-full rounded-lg border border-line bg-white px-2 text-xs"
            />
          ))}
        </div>
      </div>
    </details>
  );
}

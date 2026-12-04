import type { ChecklistResult } from "./labels";

export type ConditionRule =
  | { type: "always"; label?: string }
  | {
      type: "previous_result";
      stepPosition: number;
      operator: "equals" | "not_equals";
      value: ChecklistResult;
      label?: string;
    }
  | {
      type: "equipment_status";
      operator: "equals" | "not_equals";
      value: string;
      label?: string;
    };

export type ConditionEvaluation = {
  applicability: "applicable" | "pending" | "skipped";
  reason?: string;
};

export function parseConditionRule(value: unknown): ConditionRule {
  if (!value || typeof value !== "object") return { type: "always" };
  const candidate = value as Partial<ConditionRule> & { type?: string };
  if (candidate.type === "previous_result" && typeof candidate.stepPosition === "number") {
    return {
      type: "previous_result",
      stepPosition: candidate.stepPosition,
      operator: candidate.operator === "not_equals" ? "not_equals" : "equals",
      value: (candidate.value as ChecklistResult) ?? "non_conforme",
      label: candidate.label,
    };
  }
  if (candidate.type === "equipment_status" && typeof candidate.value === "string") {
    return {
      type: "equipment_status",
      operator: candidate.operator === "not_equals" ? "not_equals" : "equals",
      value: candidate.value,
      label: candidate.label,
    };
  }
  return { type: "always", label: candidate.label };
}

export function evaluateCondition(
  rule: ConditionRule,
  context: {
    equipmentStatus: string | null;
    previousResult: string | null | undefined;
  },
): ConditionEvaluation {
  if (rule.type === "always") return { applicability: "applicable" };

  if (rule.type === "equipment_status") {
    const matches = context.equipmentStatus === rule.value;
    const applicable = rule.operator === "equals" ? matches : !matches;
    return applicable
      ? { applicability: "applicable" }
      : {
          applicability: "skipped",
          reason:
            rule.label ??
            `Condition non satisfaite : état équipement ${rule.operator === "equals" ? "≠" : "="} ${rule.value}.`,
        };
  }

  if (context.previousResult === null || context.previousResult === undefined) {
    return {
      applicability: "pending",
      reason: `En attente du contrôle n°${rule.stepPosition}.`,
    };
  }

  const matches = context.previousResult === rule.value;
  const applicable = rule.operator === "equals" ? matches : !matches;
  return applicable
    ? { applicability: "applicable" }
    : {
        applicability: "skipped",
        reason:
          rule.label ??
          `Condition non satisfaite : résultat du contrôle n°${rule.stepPosition} ${rule.operator === "equals" ? "≠" : "="} ${rule.value}.`,
      };
}

export function conditionLabel(rule: ConditionRule): string {
  if (rule.label) return rule.label;
  if (rule.type === "always") return "Toujours applicable";
  if (rule.type === "equipment_status") {
    return `État équipement ${rule.operator === "equals" ? "=" : "≠"} ${rule.value}`;
  }
  return `Contrôle n°${rule.stepPosition} ${rule.operator === "equals" ? "=" : "≠"} ${rule.value}`;
}

export function renderTemplate(template: string, values: Record<string, string>): string {
  return template.replace(/\{(\w+)\}/g, (_match, key: string) => values[key] ?? `{${key}}`);
}

const defaultTemplates: Record<ChecklistResult, string> = {
  conforme: "Contrôle « {label} » conforme sur l'équipement {ref}.",
  non_conforme:
    "Une anomalie a été constatée lors du contrôle « {label} » sur l'équipement {ref}.",
  non_applicable: "Contrôle « {label} » non applicable sur l'équipement {ref}.",
  non_teste: "Contrôle « {label} » non testé sur l'équipement {ref}.",
};

export function buildCommentTemplates(
  label: string,
  equipmentRef: string,
  overrides?: Record<string, string> | null,
): Record<ChecklistResult, string> {
  const values = { label, ref: equipmentRef };
  return {
    conforme: renderTemplate(overrides?.conforme || defaultTemplates.conforme, values),
    non_conforme: renderTemplate(
      overrides?.non_conforme || defaultTemplates.non_conforme,
      values,
    ),
    non_applicable: renderTemplate(
      overrides?.non_applicable || defaultTemplates.non_applicable,
      values,
    ),
    non_teste: renderTemplate(overrides?.non_teste || defaultTemplates.non_teste, values),
  };
}

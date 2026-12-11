export type ValidationRule = {
  level: string;
  label: string;
  position: number;
  criticalOnly: boolean;
  isActive: boolean;
  roleCode?: string | null;
};

export type ValidationRecord = {
  level: string;
  decision: string;
};

export type ValidationProgress = {
  applicableRules: ValidationRule[];
  nextLevel: string | null;
  allApproved: boolean;
  approvedCount: number;
  totalRequired: number;
};

export function getApplicableValidationRules(
  rules: ValidationRule[],
  isCritical: boolean,
): ValidationRule[] {
  return rules
    .filter((rule) => rule.isActive)
    .filter((rule) => !rule.criticalOnly || isCritical)
    .sort((left, right) => left.position - right.position);
}

export function getValidationProgress(
  rules: ValidationRule[],
  records: ValidationRecord[],
  isCritical: boolean,
): ValidationProgress {
  const applicableRules = getApplicableValidationRules(rules, isCritical);
  const decisions = new Map(records.map((record) => [record.level, record.decision]));
  const approvedCount = applicableRules.filter(
    (rule) => decisions.get(rule.level) === "approved",
  ).length;
  const nextRule = applicableRules.find((rule) => decisions.get(rule.level) !== "approved");

  return {
    applicableRules,
    nextLevel: nextRule?.level ?? null,
    allApproved: applicableRules.length > 0 && approvedCount === applicableRules.length,
    approvedCount,
    totalRequired: applicableRules.length,
  };
}

export function canDecideValidationLevel(
  rules: ValidationRule[],
  records: ValidationRecord[],
  level: string,
  isCritical: boolean,
  actorRoleCodes: readonly string[] = [],
): { ok: true } | { ok: false; reason: string } {
  const applicableRules = getApplicableValidationRules(rules, isCritical);
  const targetIndex = applicableRules.findIndex((rule) => rule.level === level);
  if (targetIndex < 0) {
    return { ok: false, reason: "Ce niveau de validation ne s'applique pas à l'intervention." };
  }

  const targetRule = applicableRules[targetIndex];
  if (targetRule.roleCode && !actorRoleCodes.includes(targetRule.roleCode)) {
    return {
      ok: false,
      reason: `Le rôle requis pour « ${targetRule.label} » n'est pas porté par l'acteur.`,
    };
  }

  const decisions = new Map(records.map((record) => [record.level, record.decision]));
  const targetDecision = decisions.get(level);
  if (targetDecision === "approved" || targetDecision === "rejected") {
    return { ok: false, reason: "Ce niveau a déjà été décidé pour ce cycle." };
  }

  const previousPending = applicableRules
    .slice(0, targetIndex)
    .find((rule) => decisions.get(rule.level) !== "approved");
  if (previousPending) {
    return {
      ok: false,
      reason: `Le niveau précédent « ${previousPending.label} » doit être approuvé avant celui-ci.`,
    };
  }

  return { ok: true };
}

export type ChecklistResultCounts = {
  total: number;
  conforme: number;
  nonConforme: number;
  nonApplicable: number;
  nonTeste: number;
  pending: number;
};

export function summarizeChecklistResults(
  results: Array<string | null>,
): ChecklistResultCounts {
  const counts: ChecklistResultCounts = {
    total: results.length,
    conforme: 0,
    nonConforme: 0,
    nonApplicable: 0,
    nonTeste: 0,
    pending: 0,
  };

  for (const result of results) {
    if (result === "conforme") counts.conforme += 1;
    else if (result === "non_conforme") counts.nonConforme += 1;
    else if (result === "non_applicable") counts.nonApplicable += 1;
    else if (result === "non_teste") counts.nonTeste += 1;
    else counts.pending += 1;
  }

  return counts;
}

export function conformityRate(counts: ChecklistResultCounts): number {
  const evaluated = counts.conforme + counts.nonConforme;
  return evaluated > 0 ? counts.conforme / evaluated : 0;
}

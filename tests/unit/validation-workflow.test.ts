import { describe, expect, it } from "vitest";
import {
  canDecideValidationLevel,
  conformityRate,
  getApplicableValidationRules,
  getValidationProgress,
  summarizeChecklistResults,
  type ValidationRule,
} from "@/lib/validation-workflow";

const rules: ValidationRule[] = [
  {
    level: "manager",
    label: "Validation responsable d'affaires",
    position: 1,
    criticalOnly: false,
    isActive: true,
  },
  {
    level: "verification",
    label: "Vérification qualité finale",
    position: 2,
    criticalOnly: true,
    isActive: true,
  },
  {
    level: "inactive",
    label: "Règle inactive",
    position: 3,
    criticalOnly: false,
    isActive: false,
  },
];

describe("workflow de validation", () => {
  it("n'applique le second niveau qu'aux interventions critiques", () => {
    expect(getApplicableValidationRules(rules, false).map((rule) => rule.level)).toEqual([
      "manager",
    ]);
    expect(getApplicableValidationRules(rules, true).map((rule) => rule.level)).toEqual([
      "manager",
      "verification",
    ]);
  });

  it("calcule le prochain niveau et l'approbation complète", () => {
    const initial = getValidationProgress(rules, [], true);
    expect(initial.nextLevel).toBe("manager");
    expect(initial.allApproved).toBe(false);

    const partial = getValidationProgress(
      rules,
      [{ level: "manager", decision: "approved" }],
      true,
    );
    expect(partial.nextLevel).toBe("verification");
    expect(partial.approvedCount).toBe(1);

    const complete = getValidationProgress(
      rules,
      [
        { level: "manager", decision: "approved" },
        { level: "verification", decision: "approved" },
      ],
      true,
    );
    expect(complete.allApproved).toBe(true);
    expect(complete.nextLevel).toBeNull();
  });

  it("interdit de valider un niveau avant le précédent", () => {
    const blocked = canDecideValidationLevel(rules, [], "verification", true);
    expect(blocked.ok).toBe(false);
    if (!blocked.ok) expect(blocked.reason).toContain("précédent");

    const allowed = canDecideValidationLevel(
      rules,
      [{ level: "manager", decision: "approved" }],
      "verification",
      true,
    );
    expect(allowed.ok).toBe(true);
  });

  it("refuse un niveau déjà décidé ou non applicable", () => {
    const already = canDecideValidationLevel(
      rules,
      [{ level: "manager", decision: "approved" }],
      "manager",
      true,
    );
    expect(already.ok).toBe(false);

    const notApplicable = canDecideValidationLevel(rules, [], "verification", false);
    expect(notApplicable.ok).toBe(false);
  });

  it("applique le rôle requis par la règle de validation", () => {
    const restrictedRules: ValidationRule[] = [
      {
        level: "manager",
        label: "Validation responsable d'affaires",
        position: 1,
        criticalOnly: false,
        isActive: true,
        roleCode: "business_manager",
      },
    ];
    const refused = canDecideValidationLevel(
      restrictedRules,
      [],
      "manager",
      false,
      ["technician"],
    );
    expect(refused.ok).toBe(false);

    const allowed = canDecideValidationLevel(
      restrictedRules,
      [],
      "manager",
      false,
      ["business_manager"],
    );
    expect(allowed.ok).toBe(true);
  });

  it("résume les résultats sans compter les non testés comme conformes", () => {
    const summary = summarizeChecklistResults([
      "conforme",
      "conforme",
      "non_conforme",
      "non_teste",
      "non_applicable",
      null,
    ]);
    expect(summary).toEqual({
      total: 6,
      conforme: 2,
      nonConforme: 1,
      nonApplicable: 1,
      nonTeste: 1,
      pending: 1,
    });
    expect(conformityRate(summary)).toBeCloseTo(2 / 3);
  });
});

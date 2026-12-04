import { describe, expect, it } from "vitest";
import {
  buildCommentTemplates,
  evaluateCondition,
  parseConditionRule,
} from "@/lib/checklist-rules";

describe("règles conditionnelles des checklists", () => {
  it("applique un contrôle toujours applicable", () => {
    expect(evaluateCondition({ type: "always" }, { equipmentStatus: null, previousResult: null }))
      .toEqual({ applicability: "applicable" });
  });

  it("attend le résultat précédent avant d'évaluer une dépendance", () => {
    const rule = {
      type: "previous_result" as const,
      stepPosition: 1,
      operator: "equals" as const,
      value: "non_conforme" as const,
    };
    expect(evaluateCondition(rule, { equipmentStatus: "in_service", previousResult: null }))
      .toMatchObject({ applicability: "pending" });
    expect(evaluateCondition(rule, { equipmentStatus: "in_service", previousResult: "conforme" }))
      .toMatchObject({ applicability: "skipped" });
    expect(evaluateCondition(rule, { equipmentStatus: "in_service", previousResult: "non_conforme" }))
      .toMatchObject({ applicability: "applicable" });
  });

  it("évalue une condition liée à l'état de l'équipement", () => {
    const rule = {
      type: "equipment_status" as const,
      operator: "equals" as const,
      value: "degraded",
      label: "Contrôle réservé aux équipements dégradés",
    };
    expect(evaluateCondition(rule, { equipmentStatus: "degraded", previousResult: null }))
      .toMatchObject({ applicability: "applicable" });
    const skipped = evaluateCondition(rule, {
      equipmentStatus: "in_service",
      previousResult: null,
    });
    expect(skipped.applicability).toBe("skipped");
    expect(skipped.reason).toContain("dégradés");
  });

  it("produit des commentaires contextualisés sans inventer d'observation", () => {
    const templates = buildCommentTemplates("Essai alarme", "SSI-VAL-001", null);
    expect(templates.non_conforme).toContain("Essai alarme");
    expect(templates.non_conforme).toContain("SSI-VAL-001");
    expect(templates.non_conforme).not.toContain("défaut constaté");
  });

  it("normalise une règle invalide en contrôle toujours applicable", () => {
    expect(parseConditionRule({ type: "inconnu" })).toEqual({ type: "always", label: undefined });
  });
});

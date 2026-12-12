import { describe, expect, it } from "vitest";
import {
  PROCEDURE_PHASE_ORDER,
  groupItemsByPhase,
  phaseGateBlockers,
  procedurePhaseRank,
  type PhaseGateItem,
} from "@/lib/procedure-phases";

function item(overrides: Partial<PhaseGateItem> = {}): PhaseGateItem {
  return {
    label: "Contrôle",
    phaseKey: "preparation",
    isMandatory: true,
    applicabilityStatus: "applicable",
    hasResponse: false,
    ...overrides,
  };
}

describe("verrouillage des phases de mode opératoire", () => {
  it("ordonne les phases de préparation à la remise en service", () => {
    expect(PROCEDURE_PHASE_ORDER).toEqual([
      "preparation",
      "safety",
      "execution",
      "control",
      "return_to_service",
    ]);
    expect(procedurePhaseRank("preparation")).toBe(0);
    expect(procedurePhaseRank("return_to_service")).toBe(4);
    expect(procedurePhaseRank("inconnue")).toBeNull();
    expect(procedurePhaseRank(null)).toBeNull();
  });

  it("ne bloque pas les checklists historiques sans phase", () => {
    expect(
      phaseGateBlockers([item({ phaseKey: null })], "execution"),
    ).toEqual([]);
    expect(phaseGateBlockers([item()], null)).toEqual([]);
  });

  it("bloque une phase aval tant que la préparation obligatoire n'est pas renseignée", () => {
    const blockers = phaseGateBlockers(
      [item({ label: "Préparer la zone", phaseKey: "preparation" })],
      "safety",
    );
    expect(blockers.map((blocker) => blocker.label)).toEqual(["Préparer la zone"]);
  });

  it("cumule les phases amont et ignore les phases aval", () => {
    const items = [
      item({ label: "Préparation", phaseKey: "preparation" }),
      item({ label: "Sécurité", phaseKey: "safety" }),
      item({ label: "Exécution", phaseKey: "execution" }),
    ];
    const blockers = phaseGateBlockers(items, "control");
    expect(blockers.map((blocker) => blocker.label)).toEqual(["Préparation", "Sécurité", "Exécution"]);
  });

  it("ne bloque pas un contrôle non obligatoire, déjà répondu ou ignoré", () => {
    const items = [
      item({ label: "Optionnel", isMandatory: false }),
      item({ label: "Déjà répondu", hasResponse: true }),
      item({ label: "Ignoré", applicabilityStatus: "skipped" }),
    ];
    expect(phaseGateBlockers(items, "execution")).toEqual([]);
  });

  it("ne bloque pas une phase sans phase amont", () => {
    expect(phaseGateBlockers([item()], "preparation")).toEqual([]);
  });

  it("regroupe les contrôles dans l'ordre des phases et place l'héritage en dernier", () => {
    const groups = groupItemsByPhase([
      { id: "exec", phaseKey: "execution" },
      { id: "legacy", phaseKey: null },
      { id: "prep", phaseKey: "preparation" },
      { id: "safety", phaseKey: "safety" },
    ]);

    expect(groups.map((group) => group.key)).toEqual([
      "preparation",
      "safety",
      "execution",
      "__legacy__",
    ]);
    expect(groups[0].items.map((entry) => entry.id)).toEqual(["prep"]);
    expect(groups[3].items.map((entry) => entry.id)).toEqual(["legacy"]);
  });
});

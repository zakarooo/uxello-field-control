export const PROCEDURE_PHASE_ORDER = [
  "preparation",
  "safety",
  "execution",
  "control",
  "return_to_service",
] as const;

export type ProcedurePhaseKey = (typeof PROCEDURE_PHASE_ORDER)[number];

export type PhaseGateItem = {
  label: string;
  phaseKey: string | null;
  isMandatory: boolean;
  applicabilityStatus: string;
  hasResponse: boolean;
};

export function procedurePhaseRank(phaseKey: string | null | undefined): number | null {
  if (!phaseKey) return null;
  const index = PROCEDURE_PHASE_ORDER.indexOf(phaseKey as ProcedurePhaseKey);
  return index >= 0 ? index : null;
}

/**
 * Retourne les éléments obligatoires des phases amont qui n'ont pas encore de réponse.
 * Un élément non applicable/skippé ne bloque pas. Les checklists historiques sans phase
 * (phaseKey null) ne sont jamais bloquées.
 */
export function phaseGateBlockers(
  items: readonly PhaseGateItem[],
  targetPhaseKey: string | null | undefined,
): PhaseGateItem[] {
  const targetRank = procedurePhaseRank(targetPhaseKey);
  if (targetRank === null) return [];

  return items.filter((item) => {
    const rank = procedurePhaseRank(item.phaseKey);
    if (rank === null || rank >= targetRank) return false;
    if (!item.isMandatory) return false;
    if (item.applicabilityStatus === "skipped") return false;
    return !item.hasResponse;
  });
}

export type ProcedurePhaseGroup<T> = {
  key: string;
  phaseKey: string | null;
  position: number | null;
  items: T[];
};

export function groupItemsByPhase<T extends { phaseKey: string | null }>(
  items: readonly T[],
): ProcedurePhaseGroup<T>[] {
  const groups = new Map<string, ProcedurePhaseGroup<T>>();
  for (const item of items) {
    const key = item.phaseKey ?? "__legacy__";
    const group = groups.get(key) ?? {
      key,
      phaseKey: item.phaseKey,
      position: procedurePhaseRank(item.phaseKey),
      items: [],
    };
    group.items.push(item);
    groups.set(key, group);
  }

  return [...groups.values()].sort(
    (left, right) => (left.position ?? 999) - (right.position ?? 999),
  );
}

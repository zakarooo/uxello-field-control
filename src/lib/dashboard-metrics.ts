import { conformityRate, type ChecklistResultCounts } from "@/lib/validation-workflow";

export type ControlResultRow = { result: string | null; count: number };

/**
 * Agrège les contrôles d'une checklist.
 *
 * `result === null` correspond à un contrôle sans réponse (ou dont la réponse
 * n'a pas encore de résultat) : il alimente `pending`, jamais la conformité.
 */
export function summarizeControlResults(rows: ControlResultRow[]): ChecklistResultCounts {
  const counts: ChecklistResultCounts = {
    total: 0,
    conforme: 0,
    nonConforme: 0,
    nonApplicable: 0,
    nonTeste: 0,
    pending: 0,
  };

  for (const row of rows) {
    counts.total += row.count;
    if (row.result === "conforme") counts.conforme += row.count;
    else if (row.result === "non_conforme") counts.nonConforme += row.count;
    else if (row.result === "non_applicable") counts.nonApplicable += row.count;
    else if (row.result === "non_teste") counts.nonTeste += row.count;
    else counts.pending += row.count;
  }

  return counts;
}

export type CompletionMetrics = {
  total: number;
  completed: number;
  excluded: number;
  base: number;
  rate: number;
};

/**
 * Taux de réalisation : interventions validées ou clôturées sur les
 * interventions non annulées. Les brouillons restent au dénominateur :
 * la définition métier doit être confirmée avant tout changement.
 */
export function completionMetrics(statusCounts: Record<string, number>): CompletionMetrics {
  const total = Object.values(statusCounts).reduce((sum, value) => sum + value, 0);
  const completed = (statusCounts.validated ?? 0) + (statusCounts.closed ?? 0);
  const excluded = statusCounts.cancelled ?? 0;
  const base = total - excluded;

  return {
    total,
    completed,
    excluded,
    base,
    rate: base > 0 ? completed / base : 0,
  };
}

export function buildControlResults(
  rows: ControlResultRow[],
): ChecklistResultCounts & { conformityRate: number } {
  const counts = summarizeControlResults(rows);
  return { ...counts, conformityRate: conformityRate(counts) };
}

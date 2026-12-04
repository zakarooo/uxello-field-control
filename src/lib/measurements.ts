export type MeasurementOutcome = "within_range" | "outside_range" | "indeterminate";

/**
 * Aucun résultat de conformité n'est calculé sans seuil validé.
 * Un seuil incomplet ou absent produit un résultat indéterminé.
 */
export function computeMeasurementResult(
  value: number,
  threshold?: { minValue: string | null; maxValue: string | null } | null,
): MeasurementOutcome {
  if (!threshold || threshold.minValue === null || threshold.maxValue === null) {
    return "indeterminate";
  }
  const min = Number(threshold.minValue);
  const max = Number(threshold.maxValue);
  if (!Number.isFinite(min) || !Number.isFinite(max)) return "indeterminate";
  return value >= min && value <= max ? "within_range" : "outside_range";
}

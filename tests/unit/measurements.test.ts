import { describe, expect, it } from "vitest";
import { computeMeasurementResult } from "@/lib/measurements";

describe("calcul des résultats de mesure", () => {
  it("reste indéterminé sans seuil validé", () => {
    expect(computeMeasurementResult(5, null)).toBe("indeterminate");
    expect(computeMeasurementResult(5, { minValue: "1", maxValue: null })).toBe("indeterminate");
  });

  it("calcule dans la plage et hors plage lorsqu'un seuil validé existe", () => {
    expect(computeMeasurementResult(5, { minValue: "3", maxValue: "7" })).toBe("within_range");
    expect(computeMeasurementResult(2, { minValue: "3", maxValue: "7" })).toBe("outside_range");
    expect(computeMeasurementResult(8, { minValue: "3", maxValue: "7" })).toBe("outside_range");
  });

  it("reste indéterminé si le seuil est invalide", () => {
    expect(computeMeasurementResult(5, { minValue: "abc", maxValue: "7" })).toBe("indeterminate");
  });
});

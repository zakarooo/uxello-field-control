import { describe, expect, it } from "vitest";
import {
  buildControlResults,
  completionMetrics,
  summarizeControlResults,
} from "@/lib/dashboard-metrics";

describe("agrégation des contrôles", () => {
  it("compte les contrôles sans réponse comme non renseignés", () => {
    const counts = summarizeControlResults([
      { result: "conforme", count: 4 },
      { result: "non_conforme", count: 1 },
      { result: "non_applicable", count: 2 },
      { result: "non_teste", count: 1 },
      { result: null, count: 3 },
    ]);

    expect(counts).toEqual({
      total: 11,
      conforme: 4,
      nonConforme: 1,
      nonApplicable: 2,
      nonTeste: 1,
      pending: 3,
    });
  });

  it("ne compte jamais un contrôle non renseigné comme conforme", () => {
    const result = buildControlResults([
      { result: "conforme", count: 1 },
      { result: null, count: 9 },
    ]);

    expect(result.conformityRate).toBe(1);
    expect(result.pending).toBe(9);
    expect(result.total).toBe(10);
  });

  it("exclut les contrôles non applicables et non testés du taux de conformité", () => {
    const result = buildControlResults([
      { result: "conforme", count: 3 },
      { result: "non_conforme", count: 1 },
      { result: "non_applicable", count: 5 },
      { result: "non_teste", count: 2 },
    ]);

    expect(result.conformityRate).toBe(0.75);
  });

  it("retourne un taux nul sans contrôle évalué", () => {
    expect(buildControlResults([{ result: null, count: 4 }]).conformityRate).toBe(0);
  });
});

describe("taux de réalisation", () => {
  it("exclut les interventions annulées du dénominateur", () => {
    const metrics = completionMetrics({
      validated: 3,
      closed: 1,
      in_progress: 2,
      cancelled: 4,
    });

    expect(metrics.total).toBe(10);
    expect(metrics.completed).toBe(4);
    expect(metrics.excluded).toBe(4);
    expect(metrics.rate).toBeCloseTo(4 / 6);
  });

  it("retourne un taux nul quand tout est annulé", () => {
    expect(completionMetrics({ cancelled: 3 }).rate).toBe(0);
  });

  it("retourne un taux nul sans intervention", () => {
    expect(completionMetrics({}).rate).toBe(0);
  });
});

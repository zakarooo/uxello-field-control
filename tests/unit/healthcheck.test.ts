import { describe, expect, it } from "vitest";
import { evaluateHealth } from "../../scripts/healthcheck-utils";

const healthy = {
  status: "ok",
  checks: { database: "ok", databaseLatencyMs: 3, migrations: 15, storage: "local" },
  uptimeSeconds: 120,
  timestamp: "2026-12-14T10:00:00.000Z",
};

describe("évaluation de la sonde de santé", () => {
  it("accepte un service sain", () => {
    expect(evaluateHealth({ httpStatus: 200, body: healthy })).toEqual([]);
  });

  it("signale une base indisponible", () => {
    const failures = evaluateHealth({
      httpStatus: 503,
      body: { ...healthy, status: "degraded", checks: { ...healthy.checks, database: "error" } },
    });
    expect(failures).toContain("base indisponible");
    expect(failures).toContain("HTTP 503");
  });

  it("signale un stockage inconnu", () => {
    const failures = evaluateHealth({
      httpStatus: 200,
      body: { ...healthy, checks: { ...healthy.checks, storage: "unknown" } },
    });
    expect(failures).toContain("stockage indisponible");
  });

  it("signale un écart de migrations", () => {
    const failures = evaluateHealth({
      httpStatus: 200,
      body: healthy,
      expectedMigrations: "16",
    });
    expect(failures).toEqual(["migrations 15 au lieu de 16"]);
  });

  it("ignore le contrôle des migrations s'il n'est pas demandé", () => {
    expect(evaluateHealth({ httpStatus: 200, body: healthy })).toEqual([]);
  });

  it("accepte une sonde sans nombre de migrations", () => {
    expect(
      evaluateHealth({
        httpStatus: 200,
        body: { ...healthy, checks: { ...healthy.checks, migrations: null } },
        expectedMigrations: "15",
      }),
    ).toEqual([]);
  });
});

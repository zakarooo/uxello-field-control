import { describe, expect, it } from "vitest";
import {
  assertRestorableTarget,
  buildBackupFileName,
  describeConnection,
  diffRowCounts,
  parseDatabaseUrl,
} from "../../scripts/backup-utils";

const password = "Secret!2026";

function url(host: string, database: string, user = "uxello_app") {
  return `postgresql://${user}:${encodeURIComponent(password)}@${host}:5432/${database}`;
}

describe("sauvegarde et restauration", () => {
  it("analyse une URL PostgreSQL sans exposer le mot de passe", () => {
    const location = parseDatabaseUrl(url("localhost", "uxello_field_dev"));
    expect(location.host).toBe("localhost");
    expect(location.database).toBe("uxello_field_dev");
    expect(location.user).toBe("uxello_app");
    expect(location.password).toBe(password);
    expect(describeConnection(url("localhost", "uxello_field_dev"))).not.toContain(password);
  });

  it("refuse une URL non PostgreSQL", () => {
    expect(() => parseDatabaseUrl("mysql://user:pass@localhost/db")).toThrow(/PostgreSQL/);
  });

  it("génère un nom de fichier stable et sûr", () => {
    const name = buildBackupFileName(
      "Préproduction Neon",
      new Date("2026-12-14T10:20:30.000Z"),
    );
    expect(name).toBe("uxello-preproduction-neon-2026-12-14T10-20-30Z.dump");
  });

  it("compare les comptes de lignes et signale les écarts", () => {
    const differences = diffRowCounts(
      { users: 3, sites: 2, procedures: 1 },
      { users: 3, sites: 2, work_orders: 4 },
    );
    expect(differences).toEqual([
      { table: "procedures", expected: 1, actual: 0 },
      { table: "work_orders", expected: 0, actual: 4 },
    ]);
  });

  it("exige --confirm", () => {
    expect(() =>
      assertRestorableTarget({
        confirmed: false,
        appEnv: "dev",
        targetEnvName: "TEST_DATABASE_URL",
        targetUrl: url("localhost", "uxello_field_test"),
      }),
    ).toThrow(/--confirm/);
  });

  it("refuse la production", () => {
    expect(() =>
      assertRestorableTarget({
        confirmed: true,
        appEnv: "production",
        targetEnvName: "TEST_DATABASE_URL",
        targetUrl: url("localhost", "uxello_field_test"),
      }),
    ).toThrow(/production/);
  });

  it("refuse une cible hors liste blanche", () => {
    expect(() =>
      assertRestorableTarget({
        confirmed: true,
        appEnv: "dev",
        targetEnvName: "DATABASE_URL",
        targetUrl: url("localhost", "uxello_field_dev"),
      }),
    ).toThrow(/Cible refusée/);
  });

  it("refuse une cible égale à la source", () => {
    const source = url("localhost", "uxello_field_dev");
    expect(() =>
      assertRestorableTarget({
        confirmed: true,
        appEnv: "dev",
        targetEnvName: "RESTORE_DATABASE_URL",
        targetUrl: source,
        sourceUrl: source,
      }),
    ).toThrow(/identique à la source/);
  });

  it("refuse une base dont le nom évoque la production", () => {
    expect(() =>
      assertRestorableTarget({
        confirmed: true,
        appEnv: "dev",
        targetEnvName: "TEST_DATABASE_URL",
        targetUrl: url("localhost", "uxello_field_prod"),
      }),
    ).toThrow(/production/);
  });

  it("refuse Neon sans autorisation explicite", () => {
    expect(() =>
      assertRestorableTarget({
        confirmed: true,
        appEnv: "demo",
        targetEnvName: "TEST_DATABASE_URL",
        targetUrl: url("ep-test.neon.tech", "uxello_field_test"),
      }),
    ).toThrow(/Neon/);
  });

  it("accepte une restauration explicite sur la base de test", () => {
    expect(() =>
      assertRestorableTarget({
        confirmed: true,
        appEnv: "dev",
        targetEnvName: "TEST_DATABASE_URL",
        targetUrl: url("localhost", "uxello_field_test"),
      }),
    ).not.toThrow();
  });
});

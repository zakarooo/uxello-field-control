export type HealthSnapshot = {
  status?: string;
  checks?: {
    database?: string;
    databaseLatencyMs?: number | null;
    migrations?: number | null;
    storage?: string;
  };
  uptimeSeconds?: number;
  timestamp?: string;
};

/** Retourne la liste des anomalies détectées ; vide si le service est sain. */
export function evaluateHealth(input: {
  httpStatus: number;
  body: HealthSnapshot;
  expectedMigrations?: string | null;
}): string[] {
  const failures: string[] = [];
  const migrations = input.body.checks?.migrations ?? null;

  if (input.httpStatus < 200 || input.httpStatus >= 300) {
    failures.push(`HTTP ${input.httpStatus}`);
  }
  if (input.body.status !== "ok") {
    failures.push(`statut ${input.body.status ?? "inconnu"}`);
  }
  if (input.body.checks?.database !== "ok") {
    failures.push("base indisponible");
  }
  if (input.body.checks?.storage === "error" || input.body.checks?.storage === "unknown") {
    failures.push("stockage indisponible");
  }
  if (
    input.expectedMigrations &&
    migrations !== null &&
    String(migrations) !== input.expectedMigrations
  ) {
    failures.push(`migrations ${migrations} au lieu de ${input.expectedMigrations}`);
  }

  return failures;
}

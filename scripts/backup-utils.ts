/**
 * Fonctions pures de sauvegarde et de restauration.
 * Aucune connexion ici : les garde-fous sont testables sans base.
 */

export type DatabaseLocation = {
  host: string;
  port: string;
  database: string;
  user: string;
  password: string;
  sslmode: string | null;
};

const RESTORE_ALLOWED_TARGETS = new Set([
  "TEST_DATABASE_URL",
  "TEST_APP_DATABASE_URL",
  "DEMO_DATABASE_URL",
  "RESTORE_DATABASE_URL",
]);

export function parseDatabaseUrl(raw: string): DatabaseLocation {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    throw new Error("URL de base de données invalide.");
  }
  if (url.protocol !== "postgresql:" && url.protocol !== "postgres:") {
    throw new Error("Seules les URL PostgreSQL sont acceptées.");
  }
  const database = url.pathname.replace(/^\//, "");
  if (!url.hostname || !database) {
    throw new Error("URL de base de données incomplète (hôte ou base manquante).");
  }
  return {
    host: url.hostname,
    port: url.port || "5432",
    database,
    user: decodeURIComponent(url.username),
    password: decodeURIComponent(url.password),
    sslmode: url.searchParams.get("sslmode"),
  };
}

/** Représentation sûre pour les logs : jamais de mot de passe. */
export function describeConnection(raw: string): string {
  const location = parseDatabaseUrl(raw);
  return `${location.host}:${location.port}/${location.database} (${location.user})`;
}

export function buildBackupFileName(label: string, date: Date): string {
  const safeLabel =
    label
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .replace(/[^a-z0-9-]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 40) || "database";
  const stamp = date.toISOString().replace(/[:.]/g, "-").replace(/-\d{3}Z$/, "Z");
  return `uxello-${safeLabel}-${stamp}.dump`;
}

export function diffRowCounts(
  expected: Record<string, number>,
  actual: Record<string, number>,
): Array<{ table: string; expected: number; actual: number }> {
  const names = new Set([...Object.keys(expected), ...Object.keys(actual)]);
  return [...names]
    .filter((name) => (expected[name] ?? 0) !== (actual[name] ?? 0))
    .map((table) => ({ table, expected: expected[table] ?? 0, actual: actual[table] ?? 0 }))
    .sort((a, b) => a.table.localeCompare(b.table));
}

export type RestoreGuardInput = {
  confirmed: boolean;
  appEnv: string | undefined;
  targetEnvName: string;
  targetUrl: string | undefined;
  sourceUrl?: string | undefined;
  allowNeon?: boolean;
};

export function assertRestorableTarget(input: RestoreGuardInput): void {
  if (!input.confirmed) {
    throw new Error("Restauration refusée : l'option --confirm est obligatoire.");
  }
  if (input.appEnv === "production") {
    throw new Error("Restauration refusée : APP_ENV=production est interdit.");
  }
  if (!RESTORE_ALLOWED_TARGETS.has(input.targetEnvName)) {
    throw new Error(
      `Cible refusée : utilisez TEST_DATABASE_URL, TEST_APP_DATABASE_URL, DEMO_DATABASE_URL ou RESTORE_DATABASE_URL.`,
    );
  }
  if (!input.targetUrl) {
    throw new Error(`Variable ${input.targetEnvName} absente.`);
  }

  const target = parseDatabaseUrl(input.targetUrl);
  if (/prod/i.test(target.database)) {
    throw new Error("Cible refusée : le nom de la base évoque la production.");
  }
  if (input.sourceUrl) {
    const source = parseDatabaseUrl(input.sourceUrl);
    if (
      source.host === target.host &&
      source.port === target.port &&
      source.database === target.database
    ) {
      throw new Error("Cible refusée : la cible est identique à la source.");
    }
  }
  if (/neon\.tech$/i.test(target.host) && !input.allowNeon) {
    throw new Error(
      "Cible Neon refusée : ajoutez --allow-neon après avoir vérifié la branche de destination.",
    );
  }
}

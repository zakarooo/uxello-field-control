import { loadEnvFile } from "node:process";

/**
 * Résout le fichier d'environnement à charger.
 * Priorité : --env-file <chemin>, --env-file=<chemin>, ENV_FILE, puis .env.local.
 */
export function resolveEnvFile(fallback = ".env.local"): string {
  const args = process.argv.slice(2);
  const index = args.indexOf("--env-file");
  if (index >= 0 && args[index + 1]) return args[index + 1];

  const inline = args.find((arg) => arg.startsWith("--env-file="));
  if (inline) return inline.slice("--env-file=".length);

  return process.env.ENV_FILE?.trim() || fallback;
}

export function loadScriptEnv(fallback = ".env.local"): string {
  const file = resolveEnvFile(fallback);
  loadEnvFile(file);
  return file;
}

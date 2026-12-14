/**
 * Sonde de supervision pour cron, systemd, Uptime Kuma, Better Stack, etc.
 * Sortie 0 si le service est sain, 1 sinon.
 */
import { evaluateHealth, type HealthSnapshot } from "./healthcheck-utils";

const args = process.argv.slice(2);

function argValue(name: string): string | undefined {
  const index = args.indexOf(name);
  if (index >= 0 && args[index + 1]) return args[index + 1];
  const inline = args.find((arg) => arg.startsWith(`${name}=`));
  return inline ? inline.slice(name.length + 1) : undefined;
}

const url = argValue("--url") ?? process.env.HEALTHCHECK_URL ?? "http://localhost:3000/api/health";
const timeoutMs = Number(argValue("--timeout") ?? process.env.HEALTHCHECK_TIMEOUT_MS ?? 5000);
const expectedMigrations = argValue("--expect-migrations");

type HealthBody = HealthSnapshot;

async function main(): Promise<void> {
  const startedAt = Date.now();
  let response: Response;
  try {
    response = await fetch(url, {
      signal: AbortSignal.timeout(Number.isFinite(timeoutMs) ? timeoutMs : 5000),
      cache: "no-store",
    });
  } catch (error) {
    console.error(`KO ${url} : ${error instanceof Error ? error.message : "injoignable"}`);
    process.exit(1);
  }

  const elapsed = Date.now() - startedAt;
  let body: HealthBody;
  try {
    body = (await response.json()) as HealthBody;
  } catch {
    console.error(`KO ${url} : réponse non JSON (HTTP ${response.status}).`);
    process.exit(1);
  }

  const migrations = body.checks?.migrations ?? null;
  const failures = evaluateHealth({
    httpStatus: response.status,
    body,
    expectedMigrations,
  });

  if (failures.length > 0) {
    console.error(`KO ${url} (${elapsed} ms) : ${failures.join(", ")}.`);
    process.exit(1);
  }

  console.log(
    [
      `OK ${url}`,
      `${elapsed} ms`,
      `base ${body.checks?.databaseLatencyMs ?? "?"} ms`,
      `stockage ${body.checks?.storage ?? "?"}`,
      `migrations ${migrations ?? "non exposées"}`,
      `uptime ${body.uptimeSeconds ?? "?"} s`,
    ].join(" · "),
  );
}

void main();

import { sql } from "drizzle-orm";
import { db } from "@/db";
import { getStorageDriver } from "@/server/storage";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type HealthChecks = {
  database: "ok" | "error";
  databaseLatencyMs: number | null;
  migrations: number | null;
  storage: string;
};

export async function GET() {
  const startedAt = Date.now();
  const checks: HealthChecks = {
    database: "ok",
    databaseLatencyMs: null,
    migrations: null,
    storage: "unknown",
  };
  let healthy = true;

  try {
    await db.execute(sql`select 1`);
    checks.databaseLatencyMs = Date.now() - startedAt;
  } catch {
    checks.database = "error";
    healthy = false;
  }

  if (checks.database === "ok") {
    try {
      const result = await db.execute<{ count: number }>(
        sql`select count(*)::int as count from drizzle.__drizzle_migrations`,
      );
      checks.migrations = Number(result.rows[0]?.count ?? 0);
    } catch {
      // Le schéma drizzle peut être inaccessible au rôle applicatif :
      // l'absence d'information ne rend pas le service indisponible.
      checks.migrations = null;
    }
  }

  try {
    checks.storage = getStorageDriver();
  } catch {
    checks.storage = "error";
    healthy = false;
  }

  return Response.json(
    {
      status: healthy ? "ok" : "degraded",
      checks,
      uptimeSeconds: Math.round(process.uptime()),
      timestamp: new Date().toISOString(),
    },
    {
      status: healthy ? 200 : 503,
      headers: { "Cache-Control": "no-store" },
    },
  );
}

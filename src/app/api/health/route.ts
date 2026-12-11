import { sql } from "drizzle-orm";
import { db } from "@/db";
import { getStorageDriver } from "@/server/storage";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const checks: { database: "ok" | "error"; storage: string } = {
    database: "ok",
    storage: "unknown",
  };
  let healthy = true;

  try {
    await db.execute(sql`select 1`);
  } catch {
    checks.database = "error";
    healthy = false;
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
      timestamp: new Date().toISOString(),
    },
    {
      status: healthy ? 200 : 503,
      headers: { "Cache-Control": "no-store" },
    },
  );
}

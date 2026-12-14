import { sql } from "drizzle-orm";
import { createDatabase } from "../src/db/client";

export type RowCountSnapshot = {
  counts: Record<string, number>;
  migrations: { count: number; lastCreatedAt: number | null } | null;
};

/** Compte les lignes de toutes les tables du schéma public et les migrations appliquées. */
export async function collectRowCounts(rawUrl: string): Promise<RowCountSnapshot> {
  const { pool, db } = createDatabase(rawUrl);
  try {
    const tableRows = await db.execute<{ table_name: string }>(
      sql`select table_name from information_schema.tables where table_schema = 'public' and table_type = 'BASE TABLE' order by table_name`,
    );
    const counts: Record<string, number> = {};
    for (const row of tableRows.rows) {
      const safeName = row.table_name.replace(/"/g, '""');
      const result = await db.execute<{ count: number }>(
        sql.raw(`select count(*)::int as count from "public"."${safeName}"`),
      );
      counts[row.table_name] = Number(result.rows[0]?.count ?? 0);
    }

    let migrations: RowCountSnapshot["migrations"] = null;
    try {
      const result = await db.execute<{ count: number; last_created_at: string | number | null }>(
        sql`select count(*)::int as count, max(created_at) as last_created_at from drizzle.__drizzle_migrations`,
      );
      const record = result.rows[0];
      migrations = {
        count: Number(record?.count ?? 0),
        lastCreatedAt:
          record?.last_created_at === null || record?.last_created_at === undefined
            ? null
            : Number(record.last_created_at),
      };
    } catch {
      migrations = null;
    }

    return { counts, migrations };
  } finally {
    await pool.end();
  }
}

import { env } from "@/lib/env";
import { createDatabase } from "./client";

const globalForDb = globalThis as unknown as {
  __uxelloDatabase?: ReturnType<typeof createDatabase>;
};

const instance = globalForDb.__uxelloDatabase ?? createDatabase(env.DATABASE_URL);

if (process.env.NODE_ENV !== "production") {
  globalForDb.__uxelloDatabase = instance;
}

export const db = instance.db;
export const pool = instance.pool;

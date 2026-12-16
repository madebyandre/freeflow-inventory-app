import { drizzle, type NodePgDatabase } from "drizzle-orm/node-postgres";
import pg from "pg";
import * as schema from "./schema.js";

export type Database = NodePgDatabase<typeof schema>;

export interface DatabaseConnection {
  db: Database;
  close: () => Promise<void>;
}

/**
 * One driver everywhere: node-postgres. Locally it talks to the Docker Postgres;
 * in production it talks to Neon's pooled connection string, which works with
 * ordinary Postgres clients and supports the row-locking transactions the
 * Stock Ledger needs.
 */
export function connectDatabase(connectionString: string): DatabaseConnection {
  const pool = new pg.Pool({ connectionString, max: 10 });
  const db = drizzle(pool, { schema });
  return { db, close: () => pool.end() };
}

export type Transaction = Parameters<Parameters<Database["transaction"]>[0]>[0];

/** Runs a bulk statement a thousand rows at a time, so none has too many parameters. */
export async function inChunks<T>(rows: T[], write: (chunk: T[]) => Promise<void>) {
  for (let start = 0; start < rows.length; start += 1000) await write(rows.slice(start, start + 1000));
}

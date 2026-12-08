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

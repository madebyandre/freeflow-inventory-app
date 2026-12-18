import "dotenv/config";
import pg from "pg";
import { requireEnv } from "../../src/server/env.js";

/**
 * Every browser journey that starts a demo adds a live Demo Business, and only
 * 100 can exist at once. Without this, a few runs in a day fill the local
 * database and the next demo is refused as "busy". Demos are throwaway (they
 * expire after 24 hours anyway), and no other Business is touched.
 */
export default async function clearDemoBusinesses(): Promise<void> {
  const client = new pg.Client({ connectionString: requireEnv("DATABASE_URL") });
  await client.connect();
  try {
    await client.query("delete from business where is_demo");
  } finally {
    await client.end();
  }
}

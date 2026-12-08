import pg from "pg";
import { connectDatabase } from "../../../src/server/db/client.js";
import { runMigrations } from "../../../src/server/db/migrate.js";
import { testDatabaseUrl } from "./test-database-url.js";

/** Recreates the test database from scratch and migrates it, once per test run. */
export default async function setup(): Promise<void> {
  const url = new URL(testDatabaseUrl());
  const databaseName = url.pathname.slice(1);
  const adminUrl = new URL(url);
  adminUrl.pathname = "/postgres";

  const admin = new pg.Client({ connectionString: adminUrl.toString() });
  try {
    await admin.connect();
  } catch (error) {
    throw new Error(
      `Can't reach the test Postgres at ${url.host}. Is Docker running? Start it with: docker compose up -d`,
      { cause: error },
    );
  }
  try {
    await admin.query(`DROP DATABASE IF EXISTS "${databaseName}" WITH (FORCE)`);
    await admin.query(`CREATE DATABASE "${databaseName}"`);
  } finally {
    await admin.end();
  }

  const connection = connectDatabase(url.toString());
  try {
    await runMigrations(connection.db);
  } finally {
    await connection.close();
  }
}

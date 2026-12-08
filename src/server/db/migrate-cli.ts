import "dotenv/config";
import { requireEnv } from "../env.js";
import { connectDatabase } from "./client.js";
import { runMigrations } from "./migrate.js";

const connection = connectDatabase(requireEnv("DATABASE_URL"));
try {
  await runMigrations(connection.db);
  console.log("Migrations applied.");
} finally {
  await connection.close();
}

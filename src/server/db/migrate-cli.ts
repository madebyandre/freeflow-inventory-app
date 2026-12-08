import "dotenv/config";
import { connectDatabase } from "./client";
import { runMigrations } from "./migrate";

const url = process.env.DATABASE_URL;
if (!url) {
  console.error("DATABASE_URL is not set. Copy .env.example to .env first.");
  process.exit(1);
}

const connection = connectDatabase(url);
try {
  await runMigrations(connection.db);
  console.log("Migrations applied.");
} finally {
  await connection.close();
}

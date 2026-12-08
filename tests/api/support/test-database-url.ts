import "dotenv/config";
import { requireEnv } from "../../../src/server/env.js";

export function testDatabaseUrl(): string {
  return requireEnv("TEST_DATABASE_URL");
}

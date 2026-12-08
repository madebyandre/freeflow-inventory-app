// Vercel Function entry point: every /api/* request is rewritten here.
// The database pool lives at module scope so warm invocations reuse it.
import { createApp } from "../src/server/app";
import { systemClock } from "../src/server/clock";
import { connectDatabase } from "../src/server/db/client";

const databaseUrl = process.env.DATABASE_URL;
if (!databaseUrl) {
  throw new Error("DATABASE_URL is not set in the Vercel project's environment variables.");
}

const { db } = connectDatabase(databaseUrl);

export default createApp({ db, clock: systemClock });

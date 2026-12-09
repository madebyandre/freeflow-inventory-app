// Vercel Function entry point: every /api/* request is rewritten here.
// The database pool lives at module scope so warm invocations reuse it.
import { createApp } from "../src/server/app.js";
import { systemClock } from "../src/server/clock.js";
import { connectDatabase } from "../src/server/db/client.js";
import { authConfigFromEnv, requireEnv } from "../src/server/env.js";

const { db } = connectDatabase(requireEnv("DATABASE_URL"));

export default createApp({ db, clock: systemClock, auth: authConfigFromEnv() });

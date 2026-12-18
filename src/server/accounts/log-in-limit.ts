import { and, count, eq, gt } from "drizzle-orm";
import type { Clock } from "../clock.js";
import type { Database } from "../db/client.js";
import { failedLogIn } from "../db/schema.js";

const maxFailures = 5;
const windowMinutes = 15;

/**
 * Limits password guessing: after 5 wrong passwords for one email within
 * 15 minutes, that email can't log in until the window has passed.
 */
export function logInLimit(db: Database, clock: Clock) {
  return {
    /**
     * Whether the email is blocked right now, and whether it has any recent
     * mistakes at all (a clean log-in then has nothing to clear).
     */
    async check(email: string): Promise<{ blocked: boolean; hasFailures: boolean }> {
      const since = new Date(clock.now().getTime() - windowMinutes * 60 * 1000);
      const [row] = await db
        .select({ failures: count() })
        .from(failedLogIn)
        .where(and(eq(failedLogIn.email, email), gt(failedLogIn.attemptedAt, since)));
      const failures = row?.failures ?? 0;
      return { blocked: failures >= maxFailures, hasFailures: failures > 0 };
    },

    async recordFailure(email: string): Promise<void> {
      await db.insert(failedLogIn).values({ email, attemptedAt: clock.now() });
    },

    async clear(email: string): Promise<void> {
      await db.delete(failedLogIn).where(eq(failedLogIn.email, email));
    },
  };
}

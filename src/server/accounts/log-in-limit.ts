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
    async isBlocked(email: string): Promise<boolean> {
      const since = new Date(clock.now().getTime() - windowMinutes * 60 * 1000);
      const [row] = await db
        .select({ failures: count() })
        .from(failedLogIn)
        .where(and(eq(failedLogIn.email, email), gt(failedLogIn.attemptedAt, since)));
      return (row?.failures ?? 0) >= maxFailures;
    },

    async recordFailure(email: string): Promise<void> {
      await db.insert(failedLogIn).values({ email, attemptedAt: clock.now() });
    },

    async clear(email: string): Promise<void> {
      await db.delete(failedLogIn).where(eq(failedLogIn.email, email));
    },
  };
}

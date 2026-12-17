/**
 * Keeps demos from filling the free database: Demo Businesses last a day, one
 * visitor can start only a few an hour, and only so many can exist at once.
 * The counts live in Postgres because serverless instances don't share memory.
 */
import { createHmac } from "node:crypto";
import { and, count, eq, gt, lt, lte, sql } from "drizzle-orm";
import type { Database, Transaction } from "../db/client.js";
import { business, demoStart } from "../db/schema.js";
import { AppError } from "../errors.js";

const demoLifetimeMs = 24 * 60 * 60 * 1000;
const startWindowMs = 60 * 60 * 1000;
const maxStartsPerIp = 3;
const maxLiveDemos = 100;

/** Deletes Demo Businesses older than 24 hours, with everything in them, and starts too old to count. */
export async function deleteExpiredDemos(db: Database, now: Date) {
  await db
    .delete(business)
    .where(and(eq(business.isDemo, true), lt(business.createdAt, new Date(now.getTime() - demoLifetimeMs))));
  await db.delete(demoStart).where(lte(demoStart.startedAt, new Date(now.getTime() - startWindowMs)));
}

/**
 * Records one demo start, or refuses it when a limit is reached. It holds a
 * lock until the transaction ends, so simultaneous starts are counted one at a
 * time: create the Demo Business in the same transaction.
 */
export async function claimDemoStart(
  tx: Transaction,
  { ipAddress, secret, now }: { ipAddress: string; secret: string; now: Date },
) {
  await tx.execute(sql`select pg_advisory_xact_lock(hashtext('freeflow.demo_start'))`);
  // Keyed with the app's secret, so the stored hash can't be turned back into the address.
  const ipHash = createHmac("sha256", secret).update(ipAddress).digest("hex");

  const since = new Date(now.getTime() - startWindowMs);
  const [recent] = await tx
    .select({ starts: count() })
    .from(demoStart)
    .where(and(eq(demoStart.ipHash, ipHash), gt(demoStart.startedAt, since)));
  const [live] = await tx.select({ demos: count() }).from(business).where(eq(business.isDemo, true));
  if (recent!.starts >= maxStartsPerIp || live!.demos >= maxLiveDemos) {
    throw new AppError(429, "demo_busy", "Demo is busy, try again later.");
  }

  await tx.insert(demoStart).values({ ipHash, startedAt: now });
}

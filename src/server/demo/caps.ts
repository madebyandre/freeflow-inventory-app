/**
 * What one Demo Business can hold. A demo visitor is a full Admin, so without
 * these a single visitor could fill the free database. Each cap leaves room to
 * try things out on top of what a demo starts with. Normal Businesses have none.
 */
import { randomUUID } from "node:crypto";
import { and, count, eq, inArray } from "drizzle-orm";
import type { Database, Transaction } from "../db/client.js";
import { business, product, stockMovement, user } from "../db/schema.js";
import { AppError } from "../errors.js";

const caps = {
  products: { table: product, max: 60, name: "Products" },
  users: { table: user, max: 4, name: "Users" },
  movements: { table: stockMovement, max: 2000, name: "Stock Movements" },
};

/** Refuses adding `adding` more of something to a Demo Business that hasn't room for them. */
export async function assertDemoRoom(
  db: Database | Transaction,
  { id, isDemo }: { id: string; isDemo: boolean },
  kind: keyof typeof caps,
  adding = 1,
) {
  if (!isDemo || adding === 0) return;
  const { table, max, name } = caps[kind];
  const [row] = await db.select({ held: count() }).from(table).where(eq(table.businessId, id));
  if (row!.held + adding > max) {
    throw new AppError(409, "demo_limit", `A demo holds up to ${max.toLocaleString("en")} ${name}. Sign up to have no limit.`);
  }
}

/**
 * Frees an email held by a User of a Demo Business, so a demo visitor can't
 * stop its owner from using it. Call it only on behalf of a real Business or a
 * sign-up: one demo mustn't change another.
 */
export async function releaseEmailFromDemos(db: Database, email: string) {
  await db
    .update(user)
    .set({ email: `released-${randomUUID()}@demo.freeflow.invalid` })
    .where(
      and(
        eq(user.email, email),
        inArray(user.businessId, db.select({ id: business.id }).from(business).where(eq(business.isDemo, true))),
      ),
    );
}

import { eq } from "drizzle-orm";
import { randomUUID } from "node:crypto";
import { hashPassword } from "better-auth/crypto";
import type { UserRole } from "../../shared/actor.js";
import type { Database } from "../db/client.js";
import { account, session, user } from "../db/schema.js";
import { AppError } from "../errors.js";

export type Transaction = Parameters<Parameters<Database["transaction"]>[0]>[0];

/** Signs a User out everywhere by deleting their Better Auth sessions. */
export async function endSessions(db: Database | Transaction, userId: string) {
  await db.delete(session).where(eq(session.userId, userId));
}

/**
 * Inserts a User and their password account in Better Auth's tables
 * (ADR-0004). Run inside a transaction so a failure leaves nothing behind.
 */
export async function insertUserWithPassword(
  tx: Transaction,
  input: {
    businessId: string;
    name: string;
    email: string;
    password: string;
    role: UserRole;
    mustChangePassword: boolean;
    now: Date;
  },
) {
  const passwordHash = await hashPassword(input.password);
  const userId = randomUUID();
  const [created] = await tx
    .insert(user)
    .values({
      id: userId,
      name: input.name,
      email: input.email,
      createdAt: input.now,
      updatedAt: input.now,
      businessId: input.businessId,
      role: input.role,
      mustChangePassword: input.mustChangePassword,
    })
    .returning();
  await tx.insert(account).values({
    id: randomUUID(),
    accountId: userId,
    providerId: "credential",
    userId,
    password: passwordHash,
    createdAt: input.now,
    updatedAt: input.now,
  });
  return created!;
}

export function emailTaken(): AppError {
  return new AppError(409, "email_taken", "That email is already used by another User.");
}

/** True when Postgres refused a duplicate value, e.g. an email already in use. */
export function isUniqueViolation(error: unknown): boolean {
  const cause = (error as { cause?: { code?: string } })?.cause ?? error;
  return (cause as { code?: string })?.code === "23505";
}

import { and, asc, count, eq, ne } from "drizzle-orm";
import { Router } from "express";
import { hashPassword } from "better-auth/crypto";
import { z } from "zod";
import { type BusinessUser, userRoles } from "../../shared/actor.js";
import type { Auth } from "../auth.js";
import { account, business, user } from "../db/schema.js";
import type { AppDependencies } from "../dependencies.js";
import { isUniqueViolation } from "../db/errors.js";
import { assertDemoRoom, releaseEmailFromDemos } from "../demo/caps.js";
import { AppError } from "../errors.js";
import { parseBody } from "../validation.js";
import { emailField, passwordField, personNameField } from "./fields.js";
import { actorOf, requireAdmin, requireSignedIn } from "./session.js";
import {
  emailTaken,
  endSessions,
  insertUserWithPassword,
  type Transaction,
} from "./user-records.js";

const createStaffBody = z.object({
  name: personNameField,
  email: emailField,
  temporaryPassword: passwordField,
});

const resetPasswordBody = z.object({
  temporaryPassword: passwordField,
});

const changeRoleBody = z.object({
  role: z.enum(userRoles, { error: "Choose Admin or Staff." }),
});

/** User management for Admins: everything under /api/users. */
export function usersRouter({ db, clock }: AppDependencies, auth: Auth): Router {
  const router = Router();
  router.use(requireSignedIn(auth, db), requireAdmin);

  /** The Business's Users: Admins first, then Staff, each by name. */
  router.get("/", async (_req, res) => {
    const rows = await db
      .select()
      .from(user)
      .where(eq(user.businessId, actorOf(res).business.id))
      .orderBy(asc(user.role), asc(user.name));
    res.json(rows.map(toBusinessUser));
  });

  /** Creates a Staff User who must replace the temporary password at first sign-in. */
  router.post("/", async (req, res) => {
    const input = parseBody(createStaffBody, req.body);
    const actor = actorOf(res);

    await assertDemoRoom(db, actor.business, "users");
    if (!actor.business.isDemo) await releaseEmailFromDemos(db, input.email);
    const [existing] = await db.select({ id: user.id }).from(user).where(eq(user.email, input.email));
    if (existing) throw emailTaken();

    try {
      const created = await db.transaction((tx) =>
        insertUserWithPassword(tx, {
          businessId: actor.business.id,
          name: input.name,
          email: input.email,
          password: input.temporaryPassword,
          role: "staff",
          mustChangePassword: true,
          now: clock.now(),
        }),
      );
      res.status(201).json(toBusinessUser(created));
    } catch (error) {
      if (isUniqueViolation(error)) throw emailTaken();
      throw error;
    }
  });

  /** Switches a User between Admin and Staff. */
  router.patch("/:userId", async (req, res) => {
    const input = parseBody(changeRoleBody, req.body);
    const actor = actorOf(res);
    const businessId = actor.business.id;
    refuseOwnUser(actor.user.id, req.params.userId);

    const updated = await db.transaction(async (tx) => {
      const target = await lockBusinessAndFindUser(tx, businessId, req.params.userId);
      if (target.role === "admin" && input.role === "staff" && !target.deactivated) {
        await ensureAnotherActiveAdmin(tx, businessId, target.id);
      }
      const [row] = await tx
        .update(user)
        .set({ role: input.role, updatedAt: clock.now() })
        .where(eq(user.id, target.id))
        .returning();
      return row!;
    });
    res.json(toBusinessUser(updated));
  });

  /** Stops a User signing in and ends their sessions; their Stock Movements keep their name. */
  router.post("/:userId/deactivate", async (req, res) => {
    const actor = actorOf(res);
    const businessId = actor.business.id;
    refuseOwnUser(actor.user.id, req.params.userId);
    const updated = await db.transaction(async (tx) => {
      const target = await lockBusinessAndFindUser(tx, businessId, req.params.userId);
      if (target.role === "admin" && !target.deactivated) {
        await ensureAnotherActiveAdmin(tx, businessId, target.id);
      }
      const [row] = await tx
        .update(user)
        .set({ deactivated: true, updatedAt: clock.now() })
        .where(eq(user.id, target.id))
        .returning();
      await endSessions(tx, target.id);
      return row!;
    });
    res.json(toBusinessUser(updated));
  });

  /**
   * Gives a User who forgot their password a new temporary one. Their sessions
   * end, and they must choose their own password at the next sign-in.
   */
  router.post("/:userId/reset-password", async (req, res) => {
    const input = parseBody(resetPasswordBody, req.body);
    const actor = actorOf(res);
    const businessId = actor.business.id;
    refuseOwnUser(actor.user.id, req.params.userId);
    const passwordHash = await hashPassword(input.temporaryPassword);
    const now = clock.now();

    const updated = await db.transaction(async (tx) => {
      const target = await lockBusinessAndFindUser(tx, businessId, req.params.userId);
      await tx
        .update(account)
        .set({ password: passwordHash, updatedAt: now })
        .where(and(eq(account.userId, target.id), eq(account.providerId, "credential")));
      const [row] = await tx
        .update(user)
        .set({ mustChangePassword: true, updatedAt: now })
        .where(eq(user.id, target.id))
        .returning();
      await endSessions(tx, target.id);
      return row!;
    });
    res.json(toBusinessUser(updated));
  });

  /** Lets a deactivated User sign in again. */
  router.post("/:userId/reactivate", async (req, res) => {
    const businessId = actorOf(res).business.id;
    const updated = await db.transaction(async (tx) => {
      const target = await lockBusinessAndFindUser(tx, businessId, req.params.userId);
      const [row] = await tx
        .update(user)
        .set({ deactivated: false, updatedAt: clock.now() })
        .where(eq(user.id, target.id))
        .returning();
      return row!;
    });
    res.json(toBusinessUser(updated));
  });

  return router;
}

/**
 * Admins can't demote, deactivate or reset themselves: another Admin does it.
 * This keeps an Admin from locking themselves out mid-request.
 */
function refuseOwnUser(actorId: string, targetId: string) {
  if (actorId === targetId) {
    throw new AppError(409, "own_user", "You can't change your own User here. Ask another Admin.");
  }
}

/**
 * Locks the Business's row for the rest of the transaction, so two Admins
 * changing roles at the same moment can't both remove "the other" Admin,
 * then finds the User, who must belong to that Business.
 */
async function lockBusinessAndFindUser(tx: Transaction, businessId: string, userId: string) {
  await tx.select({ id: business.id }).from(business).where(eq(business.id, businessId)).for("update");
  const [target] = await tx
    .select()
    .from(user)
    .where(and(eq(user.id, userId), eq(user.businessId, businessId)));
  if (!target) throw new AppError(404, "user_not_found", "There's no such User in your Business.");
  return target;
}

/** Refuses a change that would leave the Business without an active Admin. */
async function ensureAnotherActiveAdmin(tx: Transaction, businessId: string, exceptUserId: string) {
  const [row] = await tx
    .select({ admins: count() })
    .from(user)
    .where(
      and(
        eq(user.businessId, businessId),
        eq(user.role, "admin"),
        eq(user.deactivated, false),
        ne(user.id, exceptUserId),
      ),
    );
  if ((row?.admins ?? 0) === 0) {
    throw new AppError(
      409,
      "last_admin",
      "Your Business needs at least one active Admin. Make someone else an Admin first.",
    );
  }
}

function toBusinessUser(row: typeof user.$inferSelect): BusinessUser {
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    role: row.role,
    deactivated: row.deactivated,
    mustChangePassword: row.mustChangePassword,
  };
}

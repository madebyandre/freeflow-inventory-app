import { fromNodeHeaders } from "better-auth/node";
import { eq } from "drizzle-orm";
import type { Request, RequestHandler, Response } from "express";
import type { Auth } from "../auth.js";
import type { Database } from "../db/client.js";
import { type Actor, isUserRole } from "../../shared/actor.js";
import { business } from "../db/schema.js";
import { AppError } from "../errors.js";

export type { Actor };

const actorKey = "actor";

/**
 * Rejects requests without a valid session and makes the signed-in Actor
 * available to the handlers after it. The Business always comes from the
 * session, never from the request.
 *
 * A User whose password was set by an Admin must choose their own before
 * anything else: only routes that pass `allowPendingPasswordChange` let them through.
 */
export function requireSignedIn(
  auth: Auth,
  db: Database,
  options: { allowPendingPasswordChange?: boolean } = {},
): RequestHandler {
  return async (req, res, next) => {
    const actor = await findActor(auth, db, req);
    if (!actor) {
      throw new AppError(401, "unauthenticated", "Please log in to continue.");
    }
    if (actor.user.mustChangePassword && !options.allowPendingPasswordChange) {
      throw new AppError(403, "password_change_required", "Choose a new password before continuing.");
    }
    res.locals[actorKey] = actor;
    next();
  };
}

/**
 * Lets only Admins through. Use after requireSignedIn() on every endpoint
 * that changes Products, Users or settings.
 */
export const requireAdmin: RequestHandler = (_req, res, next) => {
  if (actorOf(res).user.role !== "admin") {
    throw new AppError(403, "forbidden", "Only an Admin can do this.");
  }
  next();
};

export function actorOf(res: Response): Actor {
  const actor = res.locals[actorKey] as Actor | undefined;
  if (!actor) throw new Error("actorOf() used on a route without requireSignedIn()");
  return actor;
}

async function findActor(auth: Auth, db: Database, req: Request): Promise<Actor | null> {
  const found = await auth.api.getSession({ headers: fromNodeHeaders(req.headers) });
  if (!found || found.user.deactivated) return null;
  const role = found.user.role;
  if (!isUserRole(role)) throw new Error(`User ${found.user.id} has an unknown role: ${String(role)}`);

  const [ownBusiness] = await db
    .select()
    .from(business)
    .where(eq(business.id, found.user.businessId));
  if (!ownBusiness) return null;

  return {
    user: {
      id: found.user.id,
      name: found.user.name,
      email: found.user.email,
      role,
      mustChangePassword: Boolean(found.user.mustChangePassword),
    },
    business: {
      id: ownBusiness.id,
      name: ownBusiness.name,
      currency: ownBusiness.currency,
      deadStockWindowDays: ownBusiness.deadStockWindowDays,
      isDemo: ownBusiness.isDemo,
    },
  };
}

/** Copies Better Auth's Set-Cookie headers onto the Express response. */
export function forwardCookies(from: Headers, to: Response): void {
  const cookies = from.getSetCookie();
  if (cookies.length > 0) to.append("Set-Cookie", cookies);
}

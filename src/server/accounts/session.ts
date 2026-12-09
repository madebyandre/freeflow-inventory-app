import { fromNodeHeaders } from "better-auth/node";
import { eq } from "drizzle-orm";
import type { Request, RequestHandler, Response } from "express";
import type { Auth } from "../auth.js";
import type { Database } from "../db/client.js";
import { business, type UserRole } from "../db/schema.js";
import { AppError } from "../errors.js";

/** The signed-in User and their Business, as every authenticated endpoint sees them. */
export interface Actor {
  user: { id: string; name: string; email: string; role: UserRole };
  business: { id: string; name: string; currency: string; deadStockWindowDays: number };
}

const actorKey = "actor";

/**
 * Rejects requests without a valid session and makes the signed-in Actor
 * available to the handlers after it. The Business always comes from the
 * session, never from the request.
 */
export function requireSignedIn(auth: Auth, db: Database): RequestHandler {
  return async (req, res, next) => {
    const actor = await findActor(auth, db, req);
    if (!actor) {
      throw new AppError(401, "unauthenticated", "Please log in to continue.");
    }
    res.locals[actorKey] = actor;
    next();
  };
}

export function actorOf(res: Response): Actor {
  const actor = res.locals[actorKey] as Actor | undefined;
  if (!actor) throw new Error("actorOf() used on a route without requireSignedIn()");
  return actor;
}

async function findActor(auth: Auth, db: Database, req: Request): Promise<Actor | null> {
  const found = await auth.api.getSession({ headers: fromNodeHeaders(req.headers) });
  if (!found) return null;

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
      role: found.user.role as UserRole,
    },
    business: {
      id: ownBusiness.id,
      name: ownBusiness.name,
      currency: ownBusiness.currency,
      deadStockWindowDays: ownBusiness.deadStockWindowDays,
    },
  };
}

/** Copies Better Auth's Set-Cookie headers onto the Express response. */
export function forwardCookies(from: Headers, to: Response): void {
  const cookies = from.getSetCookie();
  if (cookies.length > 0) to.append("Set-Cookie", cookies);
}

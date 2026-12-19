import { APIError } from "better-auth/api";
import { fromNodeHeaders } from "better-auth/node";
import { eq } from "drizzle-orm";
import { type Request, type Response, Router } from "express";
import { z } from "zod";
import type { Auth } from "../auth.js";
import { business, user } from "../db/schema.js";
import type { AppDependencies } from "../dependencies.js";
import { isUniqueViolation } from "../db/errors.js";
import { releaseEmailFromDemos } from "../demo/caps.js";
import { AppError } from "../errors.js";
import { parseBody } from "../validation.js";
import { currencyField, emailField, passwordField } from "./fields.js";
import { logInLimit } from "./log-in-limit.js";
import { emailTaken, endSessions, insertUserWithPassword } from "./user-records.js";
import { actorOf, forwardCookies, requireSignedIn } from "./session.js";

const signUpBody = z.object({
  businessName: z.string({ error: "Enter your Business's name." }).trim().min(1, "Enter your Business's name.").max(120),
  currency: currencyField,
  name: z.string({ error: "Enter your name." }).trim().min(1, "Enter your name.").max(120),
  email: emailField,
  password: passwordField,
});

const changePasswordBody = z.object({
  currentPassword: z.string({ error: "Enter your current password." }).min(1, "Enter your current password."),
  newPassword: passwordField,
});

const logInBody = z.object({
  email: emailField,
  password: z.string({ error: "Enter your password." }).min(1, "Enter your password."),
});

export function accountsRouter({ db, clock }: AppDependencies, auth: Auth): Router {
  const router = Router();
  const signedInEvenWithTemporaryPassword = requireSignedIn(auth, db, { allowPendingPasswordChange: true });
  const limit = logInLimit(db, clock);

  /**
   * Signs the User in with Better Auth and sets the session cookie on the
   * response, unless the User is deactivated: then the new session is thrown
   * away before any cookie is sent.
   */
  async function signIn(req: Request, res: Response, credentials: { email: string; password: string }) {
    const result = await auth.api.signInEmail({
      body: credentials,
      headers: fromNodeHeaders(req.headers),
      returnHeaders: true,
    });
    if (result.response.user.deactivated) {
      await endSessions(db, result.response.user.id);
      throw new AppError(403, "user_deactivated", "You've been deactivated. Ask an Admin to reactivate you.");
    }
    forwardCookies(result.headers, res);
  }

  /** Creates a Business with the new User as its Admin, then signs them in. */
  router.post("/sign-up", async (req, res) => {
    const input = parseBody(signUpBody, req.body);

    await releaseEmailFromDemos(db, input.email);
    const [existing] = await db.select({ id: user.id }).from(user).where(eq(user.email, input.email));
    if (existing) throw emailTaken();

    const now = clock.now();
    try {
      await db.transaction(async (tx) => {
        const [created] = await tx
          .insert(business)
          .values({ name: input.businessName, currency: input.currency, createdAt: now })
          .returning({ id: business.id });
        await insertUserWithPassword(tx, {
          businessId: created!.id,
          name: input.name,
          email: input.email,
          password: input.password,
          role: "admin",
          mustChangePassword: false,
          now,
        });
      });
    } catch (error) {
      // Two sign-ups racing for the same email: the unique index decides.
      if (isUniqueViolation(error)) throw emailTaken();
      throw error;
    }

    await signIn(req, res, { email: input.email, password: input.password });
    res.status(201).json({ ok: true });
  });

  /** Logs in with email and password. */
  router.post("/session", async (req, res) => {
    const input = parseBody(logInBody, req.body);
    const attempts = await limit.check(input.email);
    if (attempts.blocked) {
      throw new AppError(
        429,
        "too_many_attempts",
        "Too many wrong passwords for this email. Wait 15 minutes, then try again.",
      );
    }
    try {
      await signIn(req, res, input);
    } catch (error) {
      if (error instanceof APIError) {
        await limit.recordFailure(input.email);
        throw new AppError(401, "invalid_credentials", "That email and password don't match an account.");
      }
      throw error;
    }
    // Only worth a database call when there is something to forget.
    if (attempts.hasFailures) await limit.clear(input.email);
    res.status(204).end();
  });

  /** Logs out of this device. */
  router.delete("/session", async (req, res) => {
    const signOut = await auth.api.signOut({
      headers: fromNodeHeaders(req.headers),
      returnHeaders: true,
    });
    forwardCookies(signOut.headers, res);
    res.status(204).end();
  });

  /** The signed-in User and their Business. */
  router.get("/me", signedInEvenWithTemporaryPassword, (_req, res) => {
    res.json(actorOf(res));
  });

  /**
   * Replaces the signed-in User's password. This is how a temporary password
   * set by an Admin gets replaced; it also signs the User out everywhere else.
   */
  router.post("/me/password", signedInEvenWithTemporaryPassword, async (req, res) => {
    const input = parseBody(changePasswordBody, req.body);
    if (input.newPassword === input.currentPassword) {
      throw new AppError(400, "validation_error", "Some fields need fixing.", {
        fields: { newPassword: "Choose a password different from the current one." },
      });
    }

    let changed;
    try {
      changed = await auth.api.changePassword({
        body: { ...input, revokeOtherSessions: true },
        headers: fromNodeHeaders(req.headers),
        returnHeaders: true,
      });
    } catch (error) {
      if (error instanceof APIError) {
        throw new AppError(400, "validation_error", "Some fields need fixing.", {
          fields: { currentPassword: "That isn't your current password." },
        });
      }
      throw error;
    }
    forwardCookies(changed.headers, res);

    await db
      .update(user)
      .set({ mustChangePassword: false, updatedAt: clock.now() })
      .where(eq(user.id, actorOf(res).user.id));
    res.status(204).end();
  });

  return router;
}



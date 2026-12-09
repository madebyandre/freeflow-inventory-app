import { randomUUID } from "node:crypto";
import { APIError } from "better-auth/api";
import { hashPassword } from "better-auth/crypto";
import { fromNodeHeaders } from "better-auth/node";
import { eq } from "drizzle-orm";
import { Router } from "express";
import { z } from "zod";
import type { Auth } from "../auth.js";
import { account, business, user } from "../db/schema.js";
import type { AppDependencies } from "../dependencies.js";
import { AppError } from "../errors.js";
import { parseBody } from "../validation.js";
import { actorOf, forwardCookies, requireSignedIn } from "./session.js";

const supportedCurrencies = new Set(Intl.supportedValuesOf("currency"));

const email = z.string().trim().toLowerCase().pipe(z.email("Enter a valid email address."));
const password = z
  .string()
  .min(8, "Use at least 8 characters.")
  .max(128, "Use at most 128 characters.");

const signUpBody = z.object({
  businessName: z.string().trim().min(1, "Enter your Business's name.").max(120),
  currency: z
    .string()
    .trim()
    .toUpperCase()
    .refine((code) => supportedCurrencies.has(code), "Choose a valid currency."),
  name: z.string().trim().min(1, "Enter your name.").max(120),
  email,
  password,
});

const logInBody = z.object({
  email,
  password: z.string().min(1, "Enter your password."),
});

export function accountsRouter({ db, clock }: AppDependencies, auth: Auth): Router {
  const router = Router();
  const signedIn = requireSignedIn(auth, db);

  /** Creates a Business with the new User as its Admin, then signs them in. */
  router.post("/sign-up", async (req, res) => {
    const input = parseBody(signUpBody, req.body);

    const [existing] = await db.select({ id: user.id }).from(user).where(eq(user.email, input.email));
    if (existing) throw emailTaken();

    const now = clock.now();
    const passwordHash = await hashPassword(input.password);

    try {
      await db.transaction(async (tx) => {
        const [created] = await tx
          .insert(business)
          .values({ name: input.businessName, currency: input.currency, createdAt: now })
          .returning({ id: business.id });
        const userId = randomUUID();
        await tx.insert(user).values({
          id: userId,
          name: input.name,
          email: input.email,
          createdAt: now,
          updatedAt: now,
          businessId: created!.id,
          role: "admin",
        });
        await tx.insert(account).values({
          id: randomUUID(),
          accountId: userId,
          providerId: "credential",
          userId,
          password: passwordHash,
          createdAt: now,
          updatedAt: now,
        });
      });
    } catch (error) {
      // Two sign-ups racing for the same email: the unique index decides.
      if (isUniqueViolation(error)) throw emailTaken();
      throw error;
    }

    const signIn = await auth.api.signInEmail({
      body: { email: input.email, password: input.password },
      headers: fromNodeHeaders(req.headers),
      returnHeaders: true,
    });
    forwardCookies(signIn.headers, res);
    res.status(201).json({ ok: true });
  });

  /** Logs in with email and password. */
  router.post("/session", async (req, res) => {
    const input = parseBody(logInBody, req.body);
    try {
      const signIn = await auth.api.signInEmail({
        body: input,
        headers: fromNodeHeaders(req.headers),
        returnHeaders: true,
      });
      forwardCookies(signIn.headers, res);
    } catch (error) {
      if (error instanceof APIError) {
        throw new AppError(401, "invalid_credentials", "That email and password don't match an account.");
      }
      throw error;
    }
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
  router.get("/me", signedIn, (_req, res) => {
    res.json(actorOf(res));
  });

  return router;
}

function emailTaken(): AppError {
  return new AppError(409, "email_taken", "An account with that email already exists. Try logging in.");
}

function isUniqueViolation(error: unknown): boolean {
  const cause = (error as { cause?: { code?: string } })?.cause ?? error;
  return (cause as { code?: string })?.code === "23505";
}

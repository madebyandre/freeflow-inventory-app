import { randomBytes, randomUUID } from "node:crypto";
import { fromNodeHeaders } from "better-auth/node";
import { Router } from "express";
import { forwardCookies } from "../accounts/session.js";
import { insertUserWithPassword } from "../accounts/user-records.js";
import type { Auth } from "../auth.js";
import { business } from "../db/schema.js";
import type { AppDependencies } from "../dependencies.js";
import { claimDemoStart, deleteExpiredDemos } from "./limits.js";
import { seedDemoData } from "./seed.js";

/** "Try the demo": POST /api/demo, for visitors who aren't signed in. */
export function demoRouter({ db, clock, auth: { secret } }: AppDependencies, auth: Auth): Router {
  const router = Router();

  /** Creates a Demo Business filled with sample data and signs the visitor in as its Admin. */
  router.post("/", async (req, res) => {
    const now = clock.now();
    // Nobody is ever told these: the session cookie is the only way in.
    const email = `demo-${randomUUID()}@demo.freeflow.invalid`;
    const password = randomBytes(24).toString("base64url");

    // Outside the transaction, so it still happens when this start is refused.
    await deleteExpiredDemos(db, now);
    await db.transaction(async (tx) => {
      await claimDemoStart(tx, { ipAddress: req.ip ?? "unknown", secret, now });
      const [created] = await tx
        .insert(business)
        .values({ name: "Harbour Coffee Supplies", currency: "EUR", isDemo: true, createdAt: now })
        .returning({ id: business.id });
      const admin = await insertUserWithPassword(tx, {
        businessId: created!.id,
        name: "Alex Morgan",
        email,
        password,
        role: "admin",
        mustChangePassword: false,
        now,
      });
      await seedDemoData(tx, { businessId: created!.id, userId: admin.id, now });
    });

    const signedIn = await auth.api.signInEmail({
      body: { email, password },
      headers: fromNodeHeaders(req.headers),
      returnHeaders: true,
    });
    forwardCookies(signedIn.headers, res);
    res.status(201).json({ ok: true });
  });

  return router;
}

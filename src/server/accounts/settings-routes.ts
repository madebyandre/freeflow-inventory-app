import { eq } from "drizzle-orm";
import { Router } from "express";
import { z } from "zod";
import { type BusinessSettings, deadStockWindowLimits } from "../../shared/settings.js";
import type { Auth } from "../auth.js";
import { business } from "../db/schema.js";
import type { AppDependencies } from "../dependencies.js";
import { parseBody } from "../validation.js";
import { actorOf, requireAdmin, requireSignedIn } from "./session.js";

const { min, max } = deadStockWindowLimits;

const updateSettingsBody = z.object({
  deadStockWindowDays: z
    .number({ error: "Enter a number of days." })
    .int("Enter a whole number of days.")
    .min(min, `Enter at least ${min} day.`)
    .max(max, `Enter ${max} days or fewer.`),
});

/** The Business's settings: anyone signed in can read them, only Admins change them. */
export function settingsRouter({ db }: AppDependencies, auth: Auth): Router {
  const router = Router();
  router.use(requireSignedIn(auth, db));

  router.get("/", (_req, res) => {
    res.json(toSettings(actorOf(res).business));
  });

  router.patch("/", requireAdmin, async (req, res) => {
    const input = parseBody(updateSettingsBody, req.body);
    const [updated] = await db
      .update(business)
      .set({ deadStockWindowDays: input.deadStockWindowDays })
      .where(eq(business.id, actorOf(res).business.id))
      .returning();
    res.json(toSettings(updated!));
  });

  return router;
}

function toSettings(row: { currency: string; deadStockWindowDays: number }): BusinessSettings {
  return { currency: row.currency, deadStockWindowDays: row.deadStockWindowDays };
}

import { eq } from "drizzle-orm";
import { Router } from "express";
import { z } from "zod";
import { type BusinessSettings, deadStockWindowLimits } from "../../shared/settings.js";
import type { Auth } from "../auth.js";
import { business } from "../db/schema.js";
import type { AppDependencies } from "../dependencies.js";
import { AppError } from "../errors.js";
import { currencyDecimals } from "../money.js";
import { parseBody } from "../validation.js";
import { currencyField } from "./fields.js";
import { actorOf, requireAdmin, requireSignedIn } from "./session.js";

const { min, max } = deadStockWindowLimits;

const updateSettingsBody = z
  .object({
    currency: currencyField.optional(),
    deadStockWindowDays: z
      .number({ error: "Enter a number of days." })
      .int("Enter a whole number of days.")
      .min(min, `Enter at least ${min} day.`)
      .max(max, `Enter ${max} days or fewer.`)
      .optional(),
  })
  .refine((body) => body.currency !== undefined || body.deadStockWindowDays !== undefined, {
    error: "Choose a setting to change.",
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
    const { business: own } = actorOf(res);
    // Amounts are stored in the currency's smallest unit and never converted, so a
    // currency with a different number of decimals would change what every amount means.
    if (input.currency && currencyDecimals(input.currency) !== currencyDecimals(own.currency)) {
      throw new AppError(400, "validation_error", "Some fields need fixing.", {
        fields: {
          currency: `${input.currency} has ${currencyDecimals(input.currency)} decimal places and ${own.currency} has ${currencyDecimals(own.currency)}. Choose a currency with ${currencyDecimals(own.currency)}, so no amount changes size.`,
        },
      });
    }
    const [updated] = await db
      .update(business)
      .set({
        ...(input.currency ? { currency: input.currency } : {}),
        ...(input.deadStockWindowDays !== undefined ? { deadStockWindowDays: input.deadStockWindowDays } : {}),
      })
      .where(eq(business.id, own.id))
      .returning();
    res.json(toSettings(updated!));
  });

  return router;
}

function toSettings(row: { currency: string; deadStockWindowDays: number }): BusinessSettings {
  return { currency: row.currency, deadStockWindowDays: row.deadStockWindowDays };
}

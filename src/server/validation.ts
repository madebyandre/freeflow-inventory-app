import { z } from "zod";
import { AppError } from "./errors.js";

/**
 * Parses a request body with a zod schema. Invalid input becomes a 400
 * `validation_error` whose `fields` maps each bad field to a human message.
 */
export function parseBody<Schema extends z.ZodType>(schema: Schema, body: unknown): z.infer<Schema> {
  const result = schema.safeParse(body ?? {});
  if (result.success) return result.data;

  const fields: Record<string, string> = {};
  for (const issue of result.error.issues) {
    const field = issue.path.join(".") || "body";
    fields[field] ??= issue.message;
  }
  throw new AppError(400, "validation_error", "Some fields need fixing.", { fields });
}

/**
 * Money in the currency's smallest unit: a whole number, never negative. The
 * cap (1,000,000.00 in a two-decimal currency) keeps one price well inside a
 * Postgres integer; totals across Products must still be summed as bigint.
 */
export const moneyField = z
  .number({ error: "Enter an amount." })
  .int("Enter a whole number of the currency's smallest unit.")
  .min(0, "Enter an amount of 0 or more.")
  .max(100_000_000, "That amount is too large.");

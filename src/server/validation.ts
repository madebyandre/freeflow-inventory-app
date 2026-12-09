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

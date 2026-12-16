import { z } from "zod";
import { moneyField } from "../validation.js";

/** A Product's details as the edit form and the CSV import both accept them. */
export const productFields = z.object({
  sku: z
    .string({ error: "Enter a SKU." })
    .trim()
    .min(1, "Enter a SKU.")
    .max(64, "Use at most 64 characters."),
  name: z
    .string({ error: "Enter a name." })
    .trim()
    .min(1, "Enter a name.")
    .max(200, "Use at most 200 characters."),
  category: z
    .string({ error: "Enter a Category." })
    .trim()
    .min(1, "Enter a Category.")
    .max(80, "Use at most 80 characters."),
  costPrice: moneyField,
  salePrice: moneyField,
  reorderPoint: z
    .number({ error: "Enter a Reorder Point." })
    .int("Enter a whole number.")
    .min(0, "Enter 0 or more.")
    .max(1_000_000, "That number is too large."),
});

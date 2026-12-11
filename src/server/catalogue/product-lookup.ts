import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { product } from "../db/schema.js";
import { AppError } from "../errors.js";

/**
 * Matches one Product of one Business. An id that isn't a UUID matches
 * nothing, rather than making Postgres reject the query.
 */
export function ofBusiness(businessId: string, productId: string) {
  if (!z.uuid().safeParse(productId).success) throw productNotFound();
  return and(eq(product.id, productId), eq(product.businessId, businessId));
}

export function productNotFound() {
  return new AppError(404, "product_not_found", "There's no such Product in your Business.");
}

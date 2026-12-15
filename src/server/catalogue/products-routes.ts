import { and, asc, eq, ilike, isNotNull, isNull, or, type SQL, sql } from "drizzle-orm";
import { Router } from "express";
import { z } from "zod";
import type { Product } from "../../shared/product.js";
import { actorOf, requireAdmin, requireSignedIn } from "../accounts/session.js";
import type { Auth } from "../auth.js";
import { isUniqueViolation } from "../db/errors.js";
import { product } from "../db/schema.js";
import type { AppDependencies } from "../dependencies.js";
import { AppError } from "../errors.js";
import { ofBusiness, productNotFound } from "./product-lookup.js";
import { moneyField, parseBody } from "../validation.js";

const productBody = z.object({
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

const listQuery = z.object({
  search: z.string().trim().max(200).optional(),
  category: z.string().trim().max(80).optional(),
  /** `true` lists the Archived Products instead of the ones in use. */
  archived: z.enum(["true"]).optional(),
});

/** The Business's catalogue: everything under /api/products. */
export function productsRouter({ db, clock }: AppDependencies, auth: Auth): Router {
  const router = Router();
  router.use(requireSignedIn(auth, db));

  /** The Business's Products in use by name (or the Archived ones), optionally searched by SKU or name and filtered by Category. */
  router.get("/", async (req, res) => {
    const query = parseBody(listQuery, req.query);
    const conditions: (SQL | undefined)[] = [
      eq(product.businessId, actorOf(res).business.id),
      query.archived ? isNotNull(product.archivedAt) : isNull(product.archivedAt),
    ];
    if (query.search) {
      const pattern = `%${escapeLike(query.search)}%`;
      conditions.push(or(ilike(product.sku, pattern), ilike(product.name, pattern)));
    }
    if (query.category) conditions.push(eq(product.category, query.category));

    const rows = await db
      .select()
      .from(product)
      .where(and(...conditions))
      .orderBy(asc(sql`lower(${product.name})`), asc(product.sku));
    res.json(rows.map(toProduct));
  });

  /** The distinct Categories the Business uses, to suggest while typing one. */
  router.get("/categories", async (_req, res) => {
    const rows = await db
      .selectDistinct({ category: product.category })
      .from(product)
      .where(and(eq(product.businessId, actorOf(res).business.id), isNull(product.archivedAt)));
    const categories = rows.map((row) => row.category);
    res.json(categories.sort((a, b) => a.localeCompare(b, "en", { sensitivity: "base" })));
  });

  /** Creates a Product with nothing on hand. */
  router.post("/", requireAdmin, async (req, res) => {
    const businessId = actorOf(res).business.id;
    const input = await withExistingCategory(businessId, parseBody(productBody, req.body));
    const now = clock.now();
    const [row] = await db
      .insert(product)
      .values({ ...input, businessId, createdAt: now, updatedAt: now })
      .returning()
      .catch(rethrowSkuTaken);
    res.status(201).json(toProduct(row!));
  });

  /** One Product of the Business. */
  router.get("/:productId", async (req, res) => {
    const [row] = await db
      .select()
      .from(product)
      .where(ofBusiness(actorOf(res).business.id, req.params.productId));
    if (!row) throw productNotFound();
    res.json(toProduct(row));
  });

  /** Replaces a Product's details. The SKU can change: history belongs to the Product. */
  router.patch<{ productId: string }>("/:productId", requireAdmin, async (req, res) => {
    const businessId = actorOf(res).business.id;
    const input = await withExistingCategory(businessId, parseBody(productBody, req.body));
    const [row] = await db
      .update(product)
      .set({ ...input, updatedAt: clock.now() })
      .where(ofBusiness(businessId, req.params.productId))
      .returning()
      .catch(rethrowSkuTaken);
    if (!row) throw productNotFound();
    res.json(toProduct(row));
  });

  /**
   * Archives a Product that's no longer stocked. The row is locked, as when
   * recording a Movement, so stock can't arrive between the check and the update.
   */
  router.post<{ productId: string }>("/:productId/archive", requireAdmin, async (req, res) => {
    const businessId = actorOf(res).business.id;
    const archived = await db.transaction(async (tx) => {
      const [locked] = await tx.select().from(product).where(ofBusiness(businessId, req.params.productId)).for("update");
      if (!locked) throw productNotFound();
      if (locked.archivedAt) return locked;
      if (locked.onHandQuantity > 0) {
        throw new AppError(
          409,
          "product_has_stock",
          `This Product still has ${locked.onHandQuantity} on hand. Record an Adjustment or sell the stock first, then archive it.`,
          { onHandQuantity: locked.onHandQuantity },
        );
      }
      const now = clock.now();
      const [row] = await tx
        .update(product)
        .set({ archivedAt: now, updatedAt: now })
        .where(eq(product.id, locked.id))
        .returning();
      return row!;
    });
    res.json(toProduct(archived));
  });

  /** Puts an Archived Product back in use. */
  router.post<{ productId: string }>("/:productId/unarchive", requireAdmin, async (req, res) => {
    const [row] = await db
      .update(product)
      .set({ archivedAt: null, updatedAt: clock.now() })
      .where(ofBusiness(actorOf(res).business.id, req.params.productId))
      .returning();
    if (!row) throw productNotFound();
    res.json(toProduct(row));
  });

  /**
   * Uses the spelling of a Category the Business already has when the typed one
   * differs only in case, so "coffee" joins "Coffee" instead of starting a new one.
   */
  async function withExistingCategory<T extends { category: string }>(businessId: string, input: T): Promise<T> {
    const [existing] = await db
      .select({ category: product.category })
      .from(product)
      .where(and(eq(product.businessId, businessId), sql`lower(${product.category}) = lower(${input.category})`))
      .limit(1);
    return existing ? { ...input, category: existing.category } : input;
  }

  return router;
}

/** Makes `%`, `_` and backslash in a search match themselves in an ILIKE pattern. */
function escapeLike(text: string) {
  return text.replace(/[\\%_]/g, (char) => `\\${char}`);
}

/** Turns the unique-SKU index violation into a clear field error. */
function rethrowSkuTaken(error: unknown): never {
  if (isUniqueViolation(error)) {
    throw new AppError(409, "sku_taken", "That SKU is already used by another Product.", {
      fields: { sku: "This SKU is already used by another Product." },
    });
  }
  throw error;
}

function toProduct(row: typeof product.$inferSelect): Product {
  return {
    id: row.id,
    sku: row.sku,
    name: row.name,
    category: row.category,
    costPrice: row.costPrice,
    salePrice: row.salePrice,
    reorderPoint: row.reorderPoint,
    onHandQuantity: row.onHandQuantity,
    archived: row.archivedAt !== null,
  };
}

import { and, asc, desc, eq, lte, sql } from "drizzle-orm";
import { Router } from "express";
import type { Dashboard } from "../../shared/dashboard.js";
import { actorOf, requireSignedIn } from "../accounts/session.js";
import type { Auth } from "../auth.js";
import { product } from "../db/schema.js";
import type { AppDependencies } from "../dependencies.js";

/** The dashboard's figures: GET /api/dashboard, for Admins and Staff alike. */
export function dashboardRouter({ db }: AppDependencies, auth: Auth): Router {
  const router = Router();
  router.use(requireSignedIn(auth, db));

  router.get("/", async (_req, res) => {
    const inBusiness = eq(product.businessId, actorOf(res).business.id);
    const shortfall = sql<number>`${product.reorderPoint} - ${product.onHandQuantity}`;

    const [[totals], lowStock] = await Promise.all([
      db
        .select({
          // Summed as bigint so the total can't overflow; it comes back as a string.
          stockValue: sql<string>`coalesce(sum(${product.onHandQuantity}::bigint * ${product.costPrice}), 0)`,
          productCount: sql<number>`count(*)::int`,
        })
        .from(product)
        .where(inBusiness),
      db
        .select({
          id: product.id,
          sku: product.sku,
          name: product.name,
          onHandQuantity: product.onHandQuantity,
          reorderPoint: product.reorderPoint,
          shortfall: shortfall.mapWith(Number),
        })
        .from(product)
        .where(and(inBusiness, lte(product.onHandQuantity, product.reorderPoint)))
        // Out of Stock first: an empty shelf loses sales now, a low one not yet.
        .orderBy(
          desc(eq(product.onHandQuantity, 0)),
          desc(shortfall),
          asc(sql`lower(${product.name})`),
          asc(product.sku),
        ),
    ]);

    const dashboard: Dashboard = {
      // Exact up to 2^53 minor units (about 90 trillion in a two-decimal currency), far beyond any small business.
      stockValue: Number(totals!.stockValue),
      productCount: totals!.productCount,
      lowStock,
    };
    res.json(dashboard);
  });

  return router;
}

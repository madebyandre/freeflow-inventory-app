import { and, asc, desc, eq, gt, lt, lte, sql } from "drizzle-orm";
import { Router } from "express";
import type { Dashboard, DeadStockItem } from "../../shared/dashboard.js";
import { actorOf, requireSignedIn } from "../accounts/session.js";
import type { Auth } from "../auth.js";
import type { Database } from "../db/client.js";
import { product, stockMovement } from "../db/schema.js";
import type { AppDependencies } from "../dependencies.js";

/** The dashboard's figures: GET /api/dashboard, for Admins and Staff alike. */
export function dashboardRouter({ db, clock }: AppDependencies, auth: Auth): Router {
  const router = Router();
  router.use(requireSignedIn(auth, db));

  router.get("/", async (_req, res) => {
    const { business } = actorOf(res);
    const inBusiness = eq(product.businessId, business.id);
    const shortfall = sql<number>`${product.reorderPoint} - ${product.onHandQuantity}`;

    const [[totals], lowStock, deadStock] = await Promise.all([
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
      findDeadStock(db, business.id, business.deadStockWindowDays, clock.now()),
    ]);

    const dashboard: Dashboard = {
      // Exact up to 2^53 minor units (about 90 trillion in a two-decimal currency), far beyond any small business.
      stockValue: Number(totals!.stockValue),
      productCount: totals!.productCount,
      lowStock,
      deadStockWindowDays: business.deadStockWindowDays,
      deadStock,
    };
    res.json(dashboard);
  });

  return router;
}

const dayMs = 24 * 60 * 60 * 1000;

/**
 * Products with stock on hand whose last Out (or, if they've never had one,
 * first Stock Movement) is more than the window's days before now. An Out
 * exactly `windowDays` ago still counts as inside the window.
 */
async function findDeadStock(
  db: Database,
  businessId: string,
  windowDays: number,
  now: Date,
): Promise<DeadStockItem[]> {
  const movementTimes = db
    .select({
      productId: stockMovement.productId,
      lastOutAt: sql<Date | null>`max(${stockMovement.createdAt}) filter (where ${stockMovement.type} = 'out')`.as(
        "last_out_at",
      ),
      firstMovementAt: sql<Date>`min(${stockMovement.createdAt})`.as("first_movement_at"),
    })
    .from(stockMovement)
    .where(eq(stockMovement.businessId, businessId))
    .groupBy(stockMovement.productId)
    .as("movement_times");

  const cashTiedUp = sql<string>`${product.onHandQuantity}::bigint * ${product.costPrice}`;
  const windowStart = new Date(now.getTime() - windowDays * dayMs);

  const rows = await db
    .select({
      id: product.id,
      sku: product.sku,
      name: product.name,
      onHandQuantity: product.onHandQuantity,
      cashTiedUp,
      lastOutAt: movementTimes.lastOutAt,
      firstMovementAt: movementTimes.firstMovementAt,
    })
    .from(product)
    .innerJoin(movementTimes, eq(movementTimes.productId, product.id))
    .where(
      and(
        eq(product.businessId, businessId),
        gt(product.onHandQuantity, 0),
        lt(sql`coalesce(${movementTimes.lastOutAt}, ${movementTimes.firstMovementAt})`, windowStart),
      ),
    )
    .orderBy(desc(cashTiedUp), asc(sql`lower(${product.name})`), asc(product.sku));

  const daysSince = (at: Date | string) => Math.floor((now.getTime() - new Date(at).getTime()) / dayMs);
  return rows.map(({ lastOutAt, firstMovementAt, ...row }) => ({
    ...row,
    cashTiedUp: Number(row.cashTiedUp),
    daysSinceLastOut: lastOutAt === null ? null : daysSince(lastOutAt),
    daysSinceFirstMovement: daysSince(firstMovementAt),
  }));
}

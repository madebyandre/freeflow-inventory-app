import { and, asc, desc, eq, gt, gte, isNull, lt, lte, sql } from "drizzle-orm";
import { Router } from "express";
import { z } from "zod";
import {
  type Dashboard,
  type DeadStockItem,
  defaultMarginPeriodDays,
  type MarginReport,
  marginPeriodDays,
} from "../../shared/dashboard.js";
import { actorOf, requireSignedIn } from "../accounts/session.js";
import type { Auth } from "../auth.js";
import type { Database } from "../db/client.js";
import { product, stockMovement } from "../db/schema.js";
import type { AppDependencies } from "../dependencies.js";
import { parseBody } from "../validation.js";

/** The dashboard's figures: GET /api/dashboard, for Admins and Staff alike. */
export function dashboardRouter({ db, clock }: AppDependencies, auth: Auth): Router {
  const router = Router();
  router.use(requireSignedIn(auth, db));

  router.get("/", async (_req, res) => {
    const { business } = actorOf(res);
    // Archived Products are out of use, so they count in none of the figures.
    const inBusiness = and(eq(product.businessId, business.id), isNull(product.archivedAt));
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

  router.get("/margin", async (req, res) => {
    const { business } = actorOf(res);
    const { from, to } = marginRange(parseBody(marginQuerySchema, req.query), clock.now());
    res.json(await findMargin(db, business.id, from, to));
  });

  return router;
}

const dayMs = 24 * 60 * 60 * 1000;

const isoDay = z.iso.date({ error: "Enter a date as YYYY-MM-DD." });

/** Either a preset (`days`, the default when nothing is given) or a custom `from`–`to` range, never both. */
const marginQuerySchema = z
  .object({
    days: z.enum(marginPeriodDays.map(String), { error: `Choose ${marginPeriodDays.join(", ")} days.` }).transform(Number).optional(),
    from: isoDay.optional(),
    to: isoDay.optional(),
  })
  .superRefine((query, ctx) => {
    const custom = query.from !== undefined || query.to !== undefined;
    if (custom && query.days !== undefined) {
      ctx.addIssue({
        code: "custom",
        path: ["days"],
        message: "Choose a preset or a date range, not both.",
      });
    } else if (custom && query.from === undefined) {
      ctx.addIssue({
        code: "custom",
        path: ["from"],
        message: "Enter a start date.",
      });
    } else if (custom && query.to === undefined) {
      ctx.addIssue({
        code: "custom",
        path: ["to"],
        message: "Enter an end date.",
      });
    } else if (query.from && query.to && query.from > query.to) {
      ctx.addIssue({
        code: "custom",
        path: ["to"],
        message: "The end date can't be before the start date.",
      });
    }
  });

/**
 * A preset covers the last `days` × 24 hours up to now, so an Out exactly that
 * long ago still counts. A custom range covers whole UTC days, both ends
 * included: a Business has no time zone yet.
 */
function marginRange(query: z.infer<typeof marginQuerySchema>, now: Date): { from: Date; to: Date } {
  if (query.from && query.to) {
    return {
      from: new Date(`${query.from}T00:00:00.000Z`),
      to: new Date(`${query.to}T23:59:59.999Z`),
    };
  }
  return {
    from: new Date(now.getTime() - (query.days ?? defaultMarginPeriodDays) * dayMs),
    to: now,
  };
}

/**
 * Margin per Product over [from, to]: for each Out, (Unit Sale Price − the Cost
 * Price stored at the time of the Out) × quantity. Largest Margin first.
 */
async function findMargin(db: Database, businessId: string, from: Date, to: Date): Promise<MarginReport> {
  // Outs are stored as negative quantity changes.
  const units = sql`(-${stockMovement.quantityChange})::bigint`;
  const unitsSold = sql<string>`sum(${units})`;
  const revenue = sql<string>`sum(${units} * ${stockMovement.unitSalePrice})`;
  const margin = sql<string>`sum(${units} * (${stockMovement.unitSalePrice} - ${stockMovement.costPriceAtSale}))`;

  const rows = await db
    .select({
      id: product.id,
      sku: product.sku,
      name: product.name,
      unitsSold,
      revenue,
      margin,
    })
    .from(stockMovement)
    .innerJoin(product, eq(product.id, stockMovement.productId))
    .where(
      and(
        eq(stockMovement.businessId, businessId),
        eq(stockMovement.type, "out"),
        gte(stockMovement.createdAt, from),
        lte(stockMovement.createdAt, to),
      ),
    )
    .groupBy(product.id)
    .orderBy(desc(margin), asc(sql`lower(${product.name})`), asc(product.sku));

  const products = rows.map((row) => ({
    ...row,
    unitsSold: Number(row.unitsSold),
    revenue: Number(row.revenue),
    margin: Number(row.margin),
  }));
  return {
    from: from.toISOString(),
    to: to.toISOString(),
    totalMargin: products.reduce((total, row) => total + row.margin, 0),
    products,
  };
}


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

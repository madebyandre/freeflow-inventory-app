import { and, desc, eq, gte, lte, type SQL, sql } from "drizzle-orm";
import { Router } from "express";
import { z } from "zod";
import {
  adjustmentReasonLabels,
  adjustmentReasons,
  type HistoryMovement,
  type MovementFilterOptions,
  type MovementPage,
  stockMovementLabels,
  stockMovementTypes,
} from "../../shared/stock-movement.js";
import { actorOf, requireSignedIn } from "../accounts/session.js";
import type { Auth } from "../auth.js";
import type { Database } from "../db/client.js";
import { product, stockMovement, user } from "../db/schema.js";
import type { AppDependencies } from "../dependencies.js";
import { AppError } from "../errors.js";
import { parseBody } from "../validation.js";
import { csvRow, plainAmount, safeText } from "../csv.js";

const pageSize = 50;
const exportBatchSize = 500;

const isoDay = z.iso.date({ error: "Enter a date as YYYY-MM-DD." });

const filterFields = {
  from: isoDay.optional(),
  to: isoDay.optional(),
  productId: z.uuid({ error: "Choose a Product." }).optional(),
  type: z.enum(stockMovementTypes, { error: "Choose In, Out or Adjustment." }).optional(),
  userId: z.string().min(1, "Choose a User.").max(200, "Choose a User.").optional(),
  reason: z.enum(adjustmentReasons, { error: "Choose an Adjustment Reason." }).optional(),
};

const rangeIsOrdered = {
  check: (query: { from?: string; to?: string }) => !query.from || !query.to || query.from <= query.to,
  issue: { path: ["to"], error: "The end date can't be before the start date." },
};

const filters = z.object(filterFields).refine(rangeIsOrdered.check, rangeIsOrdered.issue);

const pageQuery = z
  .object({ ...filterFields, cursor: z.string().max(200, "That page isn't valid. Reload the history.").optional() })
  .refine(rangeIsOrdered.check, rangeIsOrdered.issue);

type Filters = z.infer<typeof filters>;

/** The Business-wide Movement history: everything under /api/movements, for Admins and Staff alike. */
export function historyRouter({ db }: AppDependencies, auth: Auth): Router {
  const router = Router();
  router.use(requireSignedIn(auth, db));

  /** One page of Movements, newest first, narrowed by the filters. Pass the last page's `nextCursor` for the next one. */
  router.get("/", async (req, res) => {
    const { cursor, ...query } = parseBody(pageQuery, req.query);
    const page = await findPage(db, actorOf(res).business.id, query, cursor ? decodeCursor(cursor) : undefined, pageSize);
    res.json(page satisfies MovementPage);
  });

  /** The Products and Users the filters can choose from. */
  router.get("/filters", async (_req, res) => {
    const businessId = actorOf(res).business.id;
    const [products, users] = await Promise.all([
      db
        .select({ id: product.id, sku: product.sku, name: product.name, archivedAt: product.archivedAt })
        .from(product)
        .where(eq(product.businessId, businessId))
        .orderBy(sql`lower(${product.name})`, product.sku),
      db
        .select({ id: user.id, name: user.name, deactivated: user.deactivated })
        .from(user)
        .where(eq(user.businessId, businessId))
        .orderBy(sql`lower(${user.name})`, user.id),
    ]);
    const options: MovementFilterOptions = {
      products: products.map(({ archivedAt, ...row }) => ({ ...row, archived: archivedAt !== null })),
      users,
    };
    res.json(options);
  });

  /** Every Movement the same filters return, all pages, as a CSV file. */
  router.get("/export.csv", async (req, res) => {
    const { business } = actorOf(res);
    const query = parseBody(filters, req.query);

    res.setHeader("Content-Type", "text/csv; charset=utf-8");
    res.setHeader("Content-Disposition", 'attachment; filename="stock-movements.csv"');
    // The byte order mark makes Excel read the file as UTF-8.
    res.write("﻿");
    res.write(
      csvRow([
        "Date (UTC)",
        "SKU",
        "Product",
        "Type",
        "Quantity change",
        "Unit cost",
        "Unit sale price",
        "Cost price at sale",
        "Adjustment reason",
        "Note",
        "User",
      ]),
    );
    let cursor: Cursor | undefined;
    while (true) {
      const page = await findPage(db, business.id, query, cursor, exportBatchSize);
      for (const m of page.movements) {
        res.write(
          csvRow([
            m.createdAt,
            safeText(m.productSku),
            safeText(m.productName),
            stockMovementLabels[m.type],
            m.quantityChange,
            plainAmount(m.unitCost, business.currency),
            plainAmount(m.unitSalePrice, business.currency),
            plainAmount(m.costPriceAtSale, business.currency),
            m.adjustmentReason ? adjustmentReasonLabels[m.adjustmentReason] : null,
            safeText(m.note),
            safeText(m.userName),
          ]),
        );
      }
      if (!page.nextCursor) break;
      cursor = decodeCursor(page.nextCursor);
    }
    res.end();
  });

  return router;
}

interface Cursor {
  createdAt: Date;
  id: string;
}

function encodeCursor(row: { createdAt: Date; id: string }): string {
  return Buffer.from(`${row.createdAt.toISOString()}|${row.id}`).toString("base64url");
}

function decodeCursor(text: string): Cursor {
  const [time, id] = Buffer.from(text, "base64url").toString().split("|");
  const createdAt = new Date(time ?? "");
  if (Number.isNaN(createdAt.getTime()) || !z.uuid().safeParse(id).success) {
    throw new AppError(400, "validation_error", "Some fields need fixing.", {
      fields: { cursor: "That page isn't valid. Reload the history." },
    });
  }
  return { createdAt, id: id! };
}

/**
 * Keyset paging over (time, id), newest first: each page starts right after
 * the last row of the one before, so it stays fast however deep it goes and
 * never repeats or skips a Movement while new ones arrive.
 * A custom range is whole UTC days, both ends included: a Business has no time zone yet.
 */
async function findPage(
  db: Database,
  businessId: string,
  query: Filters,
  after: Cursor | undefined,
  limit: number,
): Promise<MovementPage> {
  const conditions: (SQL | undefined)[] = [eq(stockMovement.businessId, businessId)];
  if (query.from) conditions.push(gte(stockMovement.createdAt, new Date(`${query.from}T00:00:00.000Z`)));
  if (query.to) conditions.push(lte(stockMovement.createdAt, new Date(`${query.to}T23:59:59.999Z`)));
  if (query.productId) conditions.push(eq(stockMovement.productId, query.productId));
  if (query.type) conditions.push(eq(stockMovement.type, query.type));
  if (query.userId) conditions.push(eq(stockMovement.userId, query.userId));
  if (query.reason) conditions.push(eq(stockMovement.adjustmentReason, query.reason));
  if (after) {
    conditions.push(
      sql`(${stockMovement.createdAt}, ${stockMovement.id}) < (${after.createdAt.toISOString()}::timestamptz, ${after.id}::uuid)`,
    );
  }

  const rows = await db
    .select({
      movement: stockMovement,
      userName: user.name,
      productSku: product.sku,
      productName: product.name,
    })
    .from(stockMovement)
    .innerJoin(user, eq(user.id, stockMovement.userId))
    .innerJoin(product, eq(product.id, stockMovement.productId))
    .where(and(...conditions))
    .orderBy(desc(stockMovement.createdAt), desc(stockMovement.id))
    .limit(limit + 1);

  const shown = rows.slice(0, limit);
  const movements: HistoryMovement[] = shown.map(({ movement, userName, productSku, productName }) => ({
    id: movement.id,
    productId: movement.productId,
    productSku,
    productName,
    type: movement.type,
    quantityChange: movement.quantityChange,
    unitCost: movement.unitCost,
    unitSalePrice: movement.unitSalePrice,
    costPriceAtSale: movement.costPriceAtSale,
    adjustmentReason: movement.adjustmentReason,
    note: movement.note,
    userId: movement.userId,
    userName,
    createdAt: movement.createdAt.toISOString(),
  }));
  const last = shown.at(-1)?.movement;
  return { movements, nextCursor: rows.length > limit && last ? encodeCursor(last) : null };
}

import { desc, eq } from "drizzle-orm";
import { Router } from "express";
import { z } from "zod";
import {
  adjustmentDirections,
  adjustmentReasons,
  noteRequiredMessage,
  noteRequiredReason,
  type RecordedMovement,
  type StockMovement,
} from "../../shared/stock-movement.js";
import { actorOf, requireSignedIn } from "../accounts/session.js";
import type { Auth } from "../auth.js";
import { ofBusiness, productNotFound } from "../catalogue/product-lookup.js";
import { assertDemoRoom } from "../demo/caps.js";
import { product, stockMovement, user } from "../db/schema.js";
import type { AppDependencies } from "../dependencies.js";
import { moneyField, parseBody } from "../validation.js";
import { recordMovement } from "./ledger.js";

const quantityField = z
  .number({ error: "Enter a quantity." })
  .int("Enter a whole number of units.")
  .min(1, "Enter at least 1 unit.")
  .max(1_000_000, "That quantity is too large.");

const noteField = z
  .string()
  .trim()
  .max(500, "Use at most 500 characters.")
  .optional()
  .transform((note) => note || null);

const movementBody = z.discriminatedUnion(
  "type",
  [
    z.object({ type: z.literal("in"), quantity: quantityField, unitCost: moneyField, note: noteField }),
    z.object({ type: z.literal("out"), quantity: quantityField, unitSalePrice: moneyField, note: noteField }),
    z
      .object({
        type: z.literal("adjustment"),
        direction: z.enum(adjustmentDirections, { error: "Choose add or remove." }),
        quantity: quantityField,
        reason: z.enum(adjustmentReasons, { error: "Choose a reason." }),
        note: noteField,
      })
      .refine((input) => input.reason !== noteRequiredReason || input.note !== null, {
        path: ["note"],
        error: noteRequiredMessage,
      }),
  ],
  { error: "Choose In, Out or Adjustment." },
);

/** A Product's Stock Movements: everything under /api/products/:productId/movements. */
export function movementsRouter({ db, clock }: AppDependencies, auth: Auth): Router {
  const router = Router({ mergeParams: true });
  router.use(requireSignedIn(auth, db));

  /** Records a Stock Movement through the Stock Ledger. */
  router.post<{ productId: string }>("/", async (req, res) => {
    const { business, user: actor } = actorOf(res);
    const input = parseBody(movementBody, req.body);
    const where = ofBusiness(business.id, req.params.productId);

    await assertDemoRoom(db, business, "movements");
    const recorded = await db.transaction((tx) =>
      recordMovement(tx, { businessId: business.id, userId: actor.id, where, input, now: () => clock.now() }),
    );

    const result: RecordedMovement = {
      movement: toMovement(recorded.row, actor.name),
      onHandQuantity: recorded.onHandQuantity,
      ...(recorded.belowCost && {
        warning: {
          code: "sold_at_or_below_cost" as const,
          message: "This Out was saved at or below the Cost Price, so it earns zero or negative Margin.",
        },
      }),
    };
    res.status(201).json(result);
  });

  /** The Product's Stock Movements, newest first. */
  router.get<{ productId: string }>("/", async (req, res) => {
    const businessId = actorOf(res).business.id;
    const [found] = await db.select({ id: product.id }).from(product).where(ofBusiness(businessId, req.params.productId));
    if (!found) throw productNotFound();
    const rows = await db
      .select({ movement: stockMovement, userName: user.name })
      .from(stockMovement)
      .innerJoin(user, eq(user.id, stockMovement.userId))
      .where(eq(stockMovement.productId, found.id))
      .orderBy(desc(stockMovement.createdAt), desc(stockMovement.id));
    res.json(rows.map((row) => toMovement(row.movement, row.userName)));
  });

  return router;
}

function toMovement(row: typeof stockMovement.$inferSelect, userName: string): StockMovement {
  return {
    id: row.id,
    productId: row.productId,
    type: row.type,
    quantityChange: row.quantityChange,
    unitCost: row.unitCost,
    unitSalePrice: row.unitSalePrice,
    costPriceAtSale: row.costPriceAtSale,
    adjustmentReason: row.adjustmentReason,
    note: row.note,
    userId: row.userId,
    userName,
    createdAt: row.createdAt.toISOString(),
  };
}

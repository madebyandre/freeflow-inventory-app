import { desc, eq } from "drizzle-orm";
import { Router } from "express";
import { z } from "zod";
import {
  adjustmentDirections,
  adjustmentReasons,
  noteRequiredMessage,
  noteRequiredReason,
  type RecordedMovement, type StockMovement } from "../../shared/stock-movement.js";
import { actorOf, requireSignedIn } from "../accounts/session.js";
import type { Auth } from "../auth.js";
import { ofBusiness, productNotFound } from "../catalogue/product-lookup.js";
import { product, stockMovement, user } from "../db/schema.js";
import type { AppDependencies } from "../dependencies.js";
import { AppError } from "../errors.js";
import { moneyField, parseBody } from "../validation.js";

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

type MovementInput = z.infer<typeof movementBody>;

/** The columns only one type of Movement fills in; the others stay null. */
function typeColumns(input: MovementInput, costPrice: number) {
  const columns: Pick<
    typeof stockMovement.$inferInsert,
    "unitCost" | "unitSalePrice" | "costPriceAtSale" | "adjustmentReason"
  > = { unitCost: null, unitSalePrice: null, costPriceAtSale: null, adjustmentReason: null };
  if (input.type === "in") columns.unitCost = input.unitCost;
  if (input.type === "out") {
    columns.unitSalePrice = input.unitSalePrice;
    columns.costPriceAtSale = costPrice;
  }
  if (input.type === "adjustment") columns.adjustmentReason = input.reason;
  return columns;
}

/** How many units the Movement adds (positive) or removes (negative). */
function signedQuantity(input: MovementInput): number {
  if (input.type === "in") return input.quantity;
  if (input.type === "out") return -input.quantity;
  return input.direction === "add" ? input.quantity : -input.quantity;
}

/** A Product's Stock Movements: everything under /api/products/:productId/movements. */
export function movementsRouter({ db, clock }: AppDependencies, auth: Auth): Router {
  const router = Router({ mergeParams: true });
  router.use(requireSignedIn(auth, db));

  /**
   * Records a Stock Movement. This is the Stock Ledger's one write path: the
   * Product row is locked for the whole transaction, so concurrent Movements
   * for one Product are applied one after another and On-hand Quantity always
   * equals the sum of its Movements (ADR-0001).
   */
  router.post<{ productId: string }>("/", async (req, res) => {
    const { business, user: actor } = actorOf(res);
    const input = parseBody(movementBody, req.body);
    const where = ofBusiness(business.id, req.params.productId);

    const recorded = await db.transaction(async (tx) => {
      const [locked] = await tx.select().from(product).where(where).for("update");
      if (!locked) throw productNotFound();
      if (locked.archivedAt) {
        throw new AppError(409, "product_archived", "This Product is archived. Un-archive it before recording stock.");
      }
      const now = clock.now();

      const change = signedQuantity(input);
      const onHandQuantity = locked.onHandQuantity + change;
      if (onHandQuantity < 0) {
        const available = locked.onHandQuantity;
        throw new AppError(
          409,
          "insufficient_stock",
          `Only ${available} ${available === 1 ? "unit is" : "units are"} available.`,
          { available },
        );
      }
      if (onHandQuantity > maxOnHand) {
        throw new AppError(400, "validation_error", "Some fields need fixing.", {
          fields: { quantity: "That would put too many units on hand." },
        });
      }

      const [row] = await tx
        .insert(stockMovement)
        .values({
          businessId: business.id,
          productId: locked.id,
          userId: actor.id,
          type: input.type,
          quantityChange: change,
          ...typeColumns(input, locked.costPrice),
          note: input.note,
          createdAt: now,
        })
        .returning();
      await tx
        .update(product)
        .set({
          onHandQuantity,
          // An In replaces the Cost Price with what was just paid.
          ...(input.type === "in" ? { costPrice: input.unitCost } : {}),
          updatedAt: now,
        })
        .where(eq(product.id, locked.id));
      const belowCost = input.type === "out" && input.unitSalePrice <= locked.costPrice;
      return { row: row!, onHandQuantity, belowCost };
    });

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

/** Keeps On-hand Quantity (a Postgres integer) far from overflowing. */
const maxOnHand = 1_000_000_000;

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

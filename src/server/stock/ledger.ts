/**
 * The Stock Ledger: the only code that writes Stock Movements and On-hand
 * Quantity. It changes both in the caller's transaction, so On-hand Quantity
 * always equals the sum of a Product's Movements (ADR-0001).
 *
 * It only records Movements as of now. The one exception to "only code that
 * writes" is demo/seed.ts, which makes up a Demo Business's past.
 */
import { eq, type SQL, sql } from "drizzle-orm";
import type { AdjustmentDirection, AdjustmentReason } from "../../shared/stock-movement.js";
import { productNotFound } from "../catalogue/product-lookup.js";
import { inChunks, type Transaction } from "../db/client.js";
import { product, stockMovement } from "../db/schema.js";
import { AppError } from "../errors.js";

/** A Movement as someone asks for it, already validated. */
export type MovementInput = { quantity: number; note: string | null } & (
  | { type: "in"; unitCost: number }
  | { type: "out"; unitSalePrice: number }
  | { type: "adjustment"; direction: AdjustmentDirection; reason: AdjustmentReason }
);

/** Keeps On-hand Quantity (a Postgres integer) far from overflowing. */
const maxOnHand = 1_000_000_000;

/**
 * Records one Movement. The Product row is locked for the whole transaction, so
 * concurrent Movements for one Product are applied one after another. `now` is
 * read once the lock is held, so Movements are timed in the order they apply.
 */
export async function recordMovement(
  tx: Transaction,
  {
    businessId,
    userId,
    where,
    input,
    now: clockNow,
  }: { businessId: string; userId: string; where: SQL | undefined; input: MovementInput; now: () => Date },
) {
  const [locked] = await tx.select().from(product).where(where).for("update");
  if (!locked) throw productNotFound();
  if (locked.archivedAt) {
    throw new AppError(409, "product_archived", "This Product is archived. Un-archive it before recording stock.");
  }
  const now = clockNow();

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
      businessId,
      productId: locked.id,
      userId,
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
}

/**
 * Records Opening stock Adjustments for many Products at once. The Products must
 * have been created in this transaction, so no one else can be changing them.
 */
export async function recordOpeningStock(
  tx: Transaction,
  { businessId, userId, now }: { businessId: string; userId: string; now: Date },
  entries: { productId: string; quantity: number }[],
) {
  await inChunks(entries, async (chunk) => {
    await tx.insert(stockMovement).values(
      chunk.map((entry) => ({
        businessId,
        productId: entry.productId,
        userId,
        type: "adjustment" as const,
        quantityChange: entry.quantity,
        adjustmentReason: "opening_stock" as const,
        createdAt: now,
      })),
    );
    const values = sql.join(
      chunk.map((entry) => sql`(${entry.productId}::uuid, ${entry.quantity}::integer)`),
      sql`, `,
    );
    await tx.execute(sql`
      update ${product} set on_hand_quantity = opening.quantity
      from (values ${values}) as opening (product_id, quantity)
      where ${product.id} = opening.product_id
    `);
  });
}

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

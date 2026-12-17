/**
 * Makes up a Demo Business's catalogue and its last six months of Stock
 * Movements. This is the only code that writes Movements dated in the past
 * (ADR-0001 keeps real history as it happened), so it stays apart from the
 * Stock Ledger and must only ever be given a Business it has just created.
 */
import type { AdjustmentReason } from "../../shared/stock-movement.js";
import { inChunks, type Transaction } from "../db/client.js";
import { product, stockMovement } from "../db/schema.js";

const historyDays = 180;
const hourMs = 60 * 60 * 1000;
const dayMs = 24 * hourMs;

/**
 * How a Product's story goes, which decides where the dashboard shows it:
 * - steady: sells and is restocked
 * - low / out: restocking stopped, so it ends at or below its Reorder Point, or empty
 * - dead: stopped selling weeks ago with stock still on the shelf
 * - clearance: lately sold below cost, so its Margin is negative
 */
type Story = "steady" | "low" | "out" | "dead" | "clearance";

type SeedProduct = [
  sku: string,
  name: string,
  category: string,
  costPrice: number,
  salePrice: number,
  reorderPoint: number,
  /** It sells every this many days... */
  sellsEveryDays: number,
  /** ...about this many units. */
  unitsPerSale: number,
  story: Story,
];

// Prices in cents.
const catalogue: SeedProduct[] = [
  ["BEAN-ESP-1K", "Espresso blend beans 1kg", "Coffee", 1150, 2200, 12, 2, 3, "steady"],
  ["BEAN-HOUSE-1K", "House blend beans 1kg", "Coffee", 980, 1850, 10, 2, 3, "low"],
  ["BEAN-ETH-250", "Ethiopia single origin 250g", "Coffee", 620, 1290, 8, 4, 2, "steady"],
  ["BEAN-COL-250", "Colombia single origin 250g", "Coffee", 540, 1150, 8, 5, 2, "steady"],
  ["BEAN-DECAF-250", "Decaf beans 250g", "Coffee", 560, 1100, 6, 7, 2, "low"],
  ["BEAN-XMAS-250", "Winter spice blend 250g", "Coffee", 590, 1190, 6, 6, 2, "clearance"],
  ["TEA-EB-100", "Earl Grey loose leaf 100g", "Tea", 310, 750, 8, 5, 2, "steady"],
  ["TEA-SEN-100", "Sencha green tea 100g", "Tea", 420, 950, 6, 7, 2, "steady"],
  ["TEA-CHAI-200", "Masala chai 200g", "Tea", 480, 990, 6, 9, 1, "steady"],
  ["TEA-ROOI-100", "Rooibos 100g", "Tea", 290, 690, 5, 12, 1, "dead"],
  ["TEA-MATCHA-30", "Ceremonial matcha 30g", "Tea", 1100, 2400, 4, 10, 1, "out"],
  ["SYR-VAN-70", "Vanilla syrup 70cl", "Syrups", 390, 890, 10, 3, 2, "steady"],
  ["SYR-CAR-70", "Caramel syrup 70cl", "Syrups", 390, 890, 10, 4, 2, "low"],
  ["SYR-HAZ-70", "Hazelnut syrup 70cl", "Syrups", 390, 890, 8, 6, 2, "steady"],
  ["SYR-PUMP-70", "Pumpkin spice syrup 70cl", "Syrups", 420, 940, 6, 7, 2, "clearance"],
  ["MILK-OAT-1L", "Oat drink 1L", "Dairy alternatives", 145, 260, 36, 1, 8, "steady"],
  ["MILK-ALM-1L", "Almond drink 1L", "Dairy alternatives", 160, 280, 18, 3, 6, "out"],
  ["MILK-SOY-1L", "Soy drink 1L", "Dairy alternatives", 130, 240, 12, 5, 4, "steady"],
  ["CUP-8OZ-50", "Takeaway cups 8oz (50)", "Supplies", 320, 650, 20, 2, 4, "steady"],
  ["CUP-12OZ-50", "Takeaway cups 12oz (50)", "Supplies", 380, 750, 20, 2, 4, "low"],
  ["LID-SIP-100", "Sip lids (100)", "Supplies", 210, 450, 15, 4, 3, "steady"],
  ["STIR-WOOD-500", "Wooden stirrers (500)", "Supplies", 180, 420, 8, 8, 2, "steady"],
  ["NAP-KRAFT-500", "Kraft napkins (500)", "Supplies", 240, 520, 8, 6, 2, "steady"],
  ["FLT-V60-100", "V60 paper filters (100)", "Brewing gear", 280, 690, 10, 4, 3, "steady"],
  ["BREW-V60-02", "V60 dripper, ceramic", "Brewing gear", 1050, 2400, 3, 11, 1, "steady"],
  ["BREW-PRESS-8C", "French press 8 cup", "Brewing gear", 1400, 2900, 3, 12, 1, "dead"],
  ["BREW-AERO", "AeroPress coffee maker", "Brewing gear", 2200, 3950, 4, 9, 1, "steady"],
  ["GRIND-HAND", "Hand burr grinder", "Brewing gear", 4600, 8900, 2, 14, 1, "dead"],
  ["KETTLE-GOOSE", "Gooseneck kettle 1L", "Brewing gear", 3100, 5900, 2, 13, 1, "steady"],
  ["MUG-STONE-35", "Stoneware mug 35cl", "Merchandise", 450, 1400, 6, 8, 1, "dead"],
  ["TOTE-CANVAS", "Canvas tote bag", "Merchandise", 380, 1200, 5, 10, 1, "steady"],
];

interface SeedMovement {
  type: "in" | "out" | "adjustment";
  quantityChange: number;
  unitCost?: number;
  unitSalePrice?: number;
  costPriceAtSale?: number;
  adjustmentReason?: AdjustmentReason;
  note?: string;
  createdAt: Date;
}

/** One Product's Movements, oldest first, and where they leave it. */
function history([, , , baseCost, salePrice, reorderPoint, every, units, story]: SeedProduct, index: number, now: Date) {
  const movements: SeedMovement[] = [];
  let onHand = 0;
  let costPrice = baseCost;

  /** `daysAgo` days back; `step` keeps one day's Movements in order, all of them before now. */
  const at = (daysAgo: number, step: number) =>
    new Date(now.getTime() - daysAgo * dayMs - (10 - step) * hourMs - index * 60_000);
  const record = (movement: SeedMovement) => {
    onHand += movement.quantityChange;
    movements.push(movement);
  };
  const sell = (quantity: number, unitSalePrice: number, createdAt: Date) =>
    record({ type: "out", quantityChange: -quantity, unitSalePrice, costPriceAtSale: costPrice, createdAt });

  record({
    type: "adjustment",
    quantityChange: reorderPoint * 2 + units * 3,
    adjustmentReason: "opening_stock",
    createdAt: at(historyDays, 0),
  });

  const lastSaleDaysAgo = story === "dead" ? 45 + (index % 7) * 9 : 1;
  const restocksUntilDaysAgo = story === "low" || story === "out" ? 21 : 0;
  let sales = 0;
  let restocks = 0;
  for (let daysAgo = historyDays - 1 - (index % every); daysAgo >= lastSaleDaysAgo; daysAgo -= every) {
    sales += 1;
    const quantity = Math.min(onHand, Math.max(1, units + ((sales + index) % 3) - 1));
    if (quantity > 0) {
      const clearingOut = story === "clearance" && daysAgo <= 40;
      const discounted = sales % 9 === 0 ? Math.round(salePrice * 0.9) : salePrice;
      sell(quantity, clearingOut ? Math.round(costPrice * 0.75) : discounted, at(daysAgo, 1));
    }
    if (onHand <= reorderPoint && daysAgo >= restocksUntilDaysAgo) {
      restocks += 1;
      // Suppliers' prices drift a little from one delivery to the next.
      costPrice = Math.round(baseCost * [1.03, 0.98, 1][restocks % 3]!);
      const delivered = reorderPoint * 2 + units * 4;
      record({ type: "in", quantityChange: delivered, unitCost: costPrice, createdAt: at(daysAgo, 2) });
    }
  }

  if (index % 6 === 0 && onHand > reorderPoint + 1) {
    record({ type: "adjustment", quantityChange: -1, adjustmentReason: "damaged", createdAt: at(0, 0) });
  }
  if (index % 11 === 0) {
    record({
      type: "adjustment",
      quantityChange: 1,
      adjustmentReason: "stock_count",
      note: "Found one behind the shelf",
      createdAt: at(0, 1),
    });
  }

  if (story === "low" || story === "out") {
    const target = story === "out" ? 0 : Math.floor(reorderPoint / 2);
    if (onHand > target) sell(onHand - target, salePrice, at(0, 2));
    // A fast seller can have run out already: a small top-up leaves it low rather than empty.
    if (onHand < target) {
      record({ type: "in", quantityChange: target - onHand, unitCost: costPrice, createdAt: at(0, 2) });
    }
  }

  return { movements, onHand, costPrice };
}

/** Fills a just-created Demo Business, in a handful of bulk inserts. */
export async function seedDemoData(
  tx: Transaction,
  { businessId, userId, now }: { businessId: string; userId: string; now: Date },
) {
  const stories = catalogue.map((entry, index) => ({ entry, ...history(entry, index, now) }));
  const startedAt = new Date(now.getTime() - (historyDays + 1) * dayMs);

  const created = await tx
    .insert(product)
    .values(
      stories.map(({ entry: [sku, name, category, , salePrice, reorderPoint], onHand, costPrice }) => ({
        businessId,
        sku,
        name,
        category,
        costPrice,
        salePrice,
        reorderPoint,
        onHandQuantity: onHand,
        createdAt: startedAt,
        updatedAt: now,
      })),
    )
    .returning({ id: product.id, sku: product.sku });
  const idOfSku = new Map(created.map((row) => [row.sku, row.id]));

  const rows = stories.flatMap(({ entry: [sku], movements }) =>
    movements.map((movement) => ({ ...movement, businessId, userId, productId: idOfSku.get(sku)! })),
  );
  await inChunks(rows, async (chunk) => {
    await tx.insert(stockMovement).values(chunk);
  });
}

// Stock Movement types shared by the API and the React app.

export const stockMovementTypes = ["in", "out", "adjustment"] as const;
export type StockMovementType = (typeof stockMovementTypes)[number];

/** How each type is named on screen. */
export const stockMovementLabels: Record<StockMovementType, string> = { in: "In", out: "Out", adjustment: "Adjustment" };

/** The fixed list of Adjustment Reasons. "other" needs a note. */
export const adjustmentReasons = ["damaged", "stock_count", "opening_stock", "fixing_a_mistake", "other"] as const;
export type AdjustmentReason = (typeof adjustmentReasons)[number];

export const adjustmentDirections = ["add", "remove"] as const;
export type AdjustmentDirection = (typeof adjustmentDirections)[number];

export const adjustmentDirectionLabels: Record<AdjustmentDirection, string> = {
  add: "Add units",
  remove: "Remove units",
};

/** The one Adjustment Reason that must be explained in a note. */
export const noteRequiredReason: AdjustmentReason = "other";
export const noteRequiredMessage = "Add a note explaining the Adjustment.";

export const adjustmentReasonLabels: Record<AdjustmentReason, string> = {
  damaged: "Damaged",
  stock_count: "Stock count",
  opening_stock: "Opening stock",
  fixing_a_mistake: "Fixing a mistake",
  other: "Other",
};

/** A Stock Movement as the API returns it. Prices are in the currency's smallest unit. */
export interface StockMovement {
  id: string;
  productId: string;
  type: StockMovementType;
  /** Signed: positive when units are added, negative when removed. */
  quantityChange: number;
  /** On an In: what was paid per unit. */
  unitCost: number | null;
  /** On an Out: what was charged per unit. */
  unitSalePrice: number | null;
  /** On an Out: the Product's Cost Price when it was recorded. */
  costPriceAtSale: number | null;
  /** On an Adjustment: why it was made. */
  adjustmentReason: AdjustmentReason | null;
  note: string | null;
  userId: string;
  userName: string;
  createdAt: string;
}

/** A Stock Movement in the Business-wide history, with the Product it changed. */
export interface HistoryMovement extends StockMovement {
  productSku: string;
  productName: string;
}

/** One page of the Movement history, newest first. `nextCursor` is null on the last page. */
export interface MovementPage {
  movements: HistoryMovement[];
  nextCursor: string | null;
}

/** What the history's Product and User filters can choose from: Archived Products and deactivated Users included. */
export interface MovementFilterOptions {
  products: { id: string; sku: string; name: string; archived: boolean }[];
  users: { id: string; name: string; deactivated: boolean }[];
}

/** What recording a Stock Movement answers with. */
export interface RecordedMovement {
  movement: StockMovement;
  onHandQuantity: number;
  /** Set when an Out was saved at or below the Cost Price. */
  warning?: { code: "sold_at_or_below_cost"; message: string };
}

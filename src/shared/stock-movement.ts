// Stock Movement types shared by the API and the React app.

export const stockMovementTypes = ["in", "out"] as const;
export type StockMovementType = (typeof stockMovementTypes)[number];

/** How each type is named on screen. */
export const stockMovementLabels: Record<StockMovementType, string> = { in: "In", out: "Out" };

/** A Stock Movement as the API returns it. Prices are in the currency's smallest unit. */
export interface StockMovement {
  id: string;
  productId: string;
  type: StockMovementType;
  /** Signed: positive for an In, negative for an Out. */
  quantityChange: number;
  /** On an In: what was paid per unit. */
  unitCost: number | null;
  /** On an Out: what was charged per unit. */
  unitSalePrice: number | null;
  /** On an Out: the Product's Cost Price when it was recorded. */
  costPriceAtSale: number | null;
  note: string | null;
  userId: string;
  userName: string;
  createdAt: string;
}

/** What recording a Stock Movement answers with. */
export interface RecordedMovement {
  movement: StockMovement;
  onHandQuantity: number;
  /** Set when an Out was saved at or below the Cost Price. */
  warning?: { code: "sold_at_or_below_cost"; message: string };
}

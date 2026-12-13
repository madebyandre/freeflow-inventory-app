// Dashboard types shared by the API and the React app.

/** A Product at or below its Reorder Point. */
export interface LowStockItem {
  id: string;
  sku: string;
  name: string;
  onHandQuantity: number;
  reorderPoint: number;
  /** How many units below the Reorder Point it is: Reorder Point − On-hand Quantity, never negative. */
  shortfall: number;
}

/** A Product with stock on hand and no Out during the Dead Stock Window. */
export interface DeadStockItem {
  id: string;
  sku: string;
  name: string;
  onHandQuantity: number;
  /** On-hand Quantity × current Cost Price. */
  cashTiedUp: number;
  /** Whole days since the last Out, or null if the Product has never had one. */
  daysSinceLastOut: number | null;
  /** Whole days since the Product's first Stock Movement: how long a never-sold Product has sat. */
  daysSinceFirstMovement: number;
}

/** GET /api/dashboard. Money is in the currency's smallest unit. */
export interface Dashboard {
  /** Σ On-hand Quantity × current Cost Price (ADR-0002). */
  stockValue: number;
  productCount: number;
  /** Out of Stock first, then the rest; each group by largest shortfall, then by name. */
  lowStock: LowStockItem[];
  /** The Business's Dead Stock Window in days, which deadStock was judged by. */
  deadStockWindowDays: number;
  /** Most cash tied up first, then by name. */
  deadStock: DeadStockItem[];
}

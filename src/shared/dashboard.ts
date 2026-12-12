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

/** GET /api/dashboard. Money is in the currency's smallest unit. */
export interface Dashboard {
  /** Σ On-hand Quantity × current Cost Price (ADR-0002). */
  stockValue: number;
  productCount: number;
  /** Out of Stock first, then the rest; each group by largest shortfall, then by name. */
  lowStock: LowStockItem[];
}

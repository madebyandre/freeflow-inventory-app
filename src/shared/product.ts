// Product types shared by the API and the React app.

/** A Product as the API returns it. Prices are in the currency's smallest unit. */
export interface Product {
  id: string;
  sku: string;
  name: string;
  category: string;
  costPrice: number;
  salePrice: number;
  reorderPoint: number;
  onHandQuantity: number;
}

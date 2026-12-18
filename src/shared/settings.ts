// Business settings shared by the API and the React app.

/** The shortest and longest Dead Stock Window an Admin can choose, in days. */
export const deadStockWindowLimits = { min: 1, max: 365 } as const;

/**
 * GET and PATCH /api/settings. An Admin can change the currency to another with
 * the same number of decimals: amounts are relabelled, never converted.
 */
export interface BusinessSettings {
  /** ISO 4217 code, e.g. "USD". */
  currency: string;
  deadStockWindowDays: number;
}

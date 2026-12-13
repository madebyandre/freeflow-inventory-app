// Business settings shared by the API and the React app.

/** The shortest and longest Dead Stock Window an Admin can choose, in days. */
export const deadStockWindowLimits = { min: 1, max: 365 } as const;

/** GET and PATCH /api/settings. The currency is fixed at sign-up and only shown. */
export interface BusinessSettings {
  /** ISO 4217 code, e.g. "EUR". */
  currency: string;
  deadStockWindowDays: number;
}

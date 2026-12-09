// Types shared by the API and the React app. No runtime dependencies on either side.

export const userRoles = ["admin", "staff"] as const;
export type UserRole = (typeof userRoles)[number];

export function isUserRole(value: unknown): value is UserRole {
  return userRoles.includes(value as UserRole);
}

/** The signed-in User and their Business, as returned by GET /api/me. */
export interface Actor {
  user: { id: string; name: string; email: string; role: UserRole };
  business: {
    id: string;
    name: string;
    /** ISO 4217 code, e.g. "EUR". */
    currency: string;
    deadStockWindowDays: number;
  };
}

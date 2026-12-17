// Types shared by the API and the React app. No runtime dependencies on either side.

export const userRoles = ["admin", "staff"] as const;
export type UserRole = (typeof userRoles)[number];

export function isUserRole(value: unknown): value is UserRole {
  return userRoles.includes(value as UserRole);
}

/** The signed-in User and their Business, as returned by GET /api/me. */
export interface Actor {
  user: {
    id: string;
    name: string;
    email: string;
    role: UserRole;
    /** Set when an Admin created or reset the password; cleared once the User picks their own. */
    mustChangePassword: boolean;
  };
  business: {
    id: string;
    name: string;
    /** ISO 4217 code, e.g. "EUR". */
    currency: string;
    deadStockWindowDays: number;
    /** A Demo Business: the app says so and offers sign-up. */
    isDemo: boolean;
  };
}

/** A User of the Business as Admins see them on the Users page. */
export interface BusinessUser {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  deactivated: boolean;
  mustChangePassword: boolean;
}

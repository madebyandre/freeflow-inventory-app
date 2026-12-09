import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import type { Database } from "./db/client.js";
import { account, session, user, verification } from "./db/schema.js";

export interface AuthConfig {
  /** Signs session cookies. BETTER_AUTH_SECRET; at least 32 random characters. */
  secret: string;
  /** Public URL of the app, e.g. https://freeflow-inventory-app.vercel.app. */
  baseUrl: string;
}

/**
 * Better Auth, used only through its server API (ADR-0004): it hashes and
 * checks passwords and manages sessions. Its HTTP routes are never mounted,
 * and sign-up goes through Freeflow's own endpoint, which creates the Business.
 */
export function createAuth(db: Database, config: AuthConfig) {
  return betterAuth({
    secret: config.secret,
    baseURL: config.baseUrl,
    database: drizzleAdapter(db, {
      provider: "pg",
      schema: { user, session, account, verification },
    }),
    emailAndPassword: {
      enabled: true,
      disableSignUp: true,
      minPasswordLength: 8,
      maxPasswordLength: 128,
    },
    session: {
      expiresIn: 60 * 60 * 24 * 30, // stay signed in for 30 days
      updateAge: 60 * 60 * 24, // refresh the expiry at most once a day
    },
    user: {
      additionalFields: {
        businessId: { type: "string", required: true, input: false },
        role: { type: "string", required: true, input: false },
        mustChangePassword: { type: "boolean", required: false, defaultValue: false, input: false },
        deactivated: { type: "boolean", required: false, defaultValue: false, input: false },
      },
    },
    telemetry: { enabled: false },
  });
}

export type Auth = ReturnType<typeof createAuth>;

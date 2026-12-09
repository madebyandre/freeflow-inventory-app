import type { AuthConfig } from "./auth.js";

/** Reads a required environment variable, failing with a message that says how to fix it. */
export function requireEnv(name: string): string {
  const value = process.env[name];
  if (!value) {
    throw new Error(
      `${name} is not set. Locally, copy .env.example to .env; on Vercel, add it to the project's environment variables.`,
    );
  }
  return value;
}

export function authConfigFromEnv(): AuthConfig {
  return { secret: requireEnv("BETTER_AUTH_SECRET"), baseUrl: requireEnv("BETTER_AUTH_URL") };
}

import express, { type Express } from "express";
import type { Clock } from "./clock";
import type { Database } from "./db/client";
import { apiNotFound, errorHandler } from "./errors";
import { healthRouter } from "./routes/health";

export interface AppDependencies {
  db: Database;
  clock: Clock;
}

/**
 * Builds the Freeflow API. Production (Vercel), local dev, preview and tests
 * all create the app through this factory, so they differ only in what they pass in.
 */
export function createApp(deps: AppDependencies): Express {
  const app = express();
  app.disable("x-powered-by");
  app.use(express.json());
  app.use("/api/health", healthRouter(deps));
  app.use("/api", apiNotFound);
  app.use(errorHandler);
  return app;
}

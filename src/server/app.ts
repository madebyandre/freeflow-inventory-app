import express, { type Express } from "express";
import { accountsRouter } from "./accounts/routes.js";
import { settingsRouter } from "./accounts/settings-routes.js";
import { usersRouter } from "./accounts/users-routes.js";
import { createAuth } from "./auth.js";
import { demoRouter } from "./demo/routes.js";
import { importRouter } from "./catalogue/import-routes.js";
import { productsRouter } from "./catalogue/products-routes.js";
import type { AppDependencies } from "./dependencies.js";
import { apiNotFound, errorHandler } from "./errors.js";
import { dashboardRouter } from "./insights/dashboard-routes.js";
import { healthRouter } from "./routes/health.js";
import { historyRouter } from "./stock/history-routes.js";
import { movementsRouter } from "./stock/movements-routes.js";

/**
 * Builds the Freeflow API. Production (Vercel), local dev, preview and tests
 * all create the app through this factory, so they differ only in what they pass in.
 */
export function createApp(deps: AppDependencies): Express {
  const auth = createAuth(deps.db, deps.auth);

  const app = express();
  app.disable("x-powered-by");
  // Vercel's proxy sets X-Forwarded-For to the visitor's address; req.ip reads it.
  app.set("trust proxy", 1);
  app.use(express.json());
  app.use("/api/health", healthRouter(deps));
  app.use("/api/demo", demoRouter(deps, auth));
  app.use("/api", accountsRouter(deps, auth));
  app.use("/api/users", usersRouter(deps, auth));
  app.use("/api/settings", settingsRouter(deps, auth));
  app.use("/api/movements", historyRouter(deps, auth));
  app.use("/api/products/:productId/movements", movementsRouter(deps, auth));
  app.use("/api/products", productsRouter(deps, auth));
  app.use("/api/imports", importRouter(deps, auth));
  app.use("/api/dashboard", dashboardRouter(deps, auth));
  app.use("/api", apiNotFound);
  app.use(errorHandler);
  return app;
}

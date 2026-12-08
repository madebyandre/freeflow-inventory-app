import { sql } from "drizzle-orm";
import { Router } from "express";
import type { AppDependencies } from "../dependencies.js";

export function healthRouter({ db, clock }: AppDependencies): Router {
  const router = Router();

  router.get("/", async (_req, res) => {
    await db.execute(sql`select 1`);
    res.json({ status: "ok", database: "ok", time: clock.now().toISOString() });
  });

  return router;
}

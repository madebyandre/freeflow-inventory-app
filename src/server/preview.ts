// Serves the production build locally, routed the same way as on Vercel:
// landing page at /, React app at /app, API at /api. Playwright runs against this.
import "dotenv/config";
import path from "node:path";
import express from "express";
import { createApp } from "./app.js";
import { systemClock } from "./clock.js";
import { connectDatabase } from "./db/client.js";
import { authConfigFromEnv, requireEnv } from "./env.js";

const root = path.resolve(import.meta.dirname, "../..");
const dist = path.join(root, "dist");
const port = Number(process.env.PORT ?? 4173);

const { db } = connectDatabase(requireEnv("DATABASE_URL"));

const server = express();
server.use(createApp({ db, clock: systemClock, auth: authConfigFromEnv() }));
server.use(express.static(dist));
server.get(["/app", "/app/{*path}"], (_req, res) => {
  res.sendFile(path.join(dist, "app/index.html"));
});

server.listen(port, () => {
  console.log(`Freeflow preview: http://localhost:${port}`);
});

// Serves the production build locally, routed the same way as on Vercel:
// landing page at /, React app at /app, API at /api. Playwright runs against this.
import "dotenv/config";
import path from "node:path";
import express from "express";
import { createApp } from "./app";
import { systemClock } from "./clock";
import { connectDatabase } from "./db/client";

const root = path.resolve(import.meta.dirname, "../..");
const dist = path.join(root, "dist");
const port = Number(process.env.PORT ?? 4173);
const databaseUrl = process.env.DATABASE_URL;
if (!databaseUrl) throw new Error("DATABASE_URL is not set. Copy .env.example to .env first.");

const { db } = connectDatabase(databaseUrl);

const server = express();
server.use(createApp({ db, clock: systemClock }));
server.use(express.static(dist));
server.get(["/app", "/app/{*path}"], (_req, res) => {
  res.sendFile(path.join(dist, "app/index.html"));
});

server.listen(port, () => {
  console.log(`Freeflow preview: http://localhost:${port}`);
});

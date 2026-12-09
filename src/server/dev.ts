// Local development server: the API, the React app with hot reload at /app,
// and the landing page at /, all on one port like production.
import "dotenv/config";
import path from "node:path";
import express from "express";
import { createServer as createViteServer } from "vite";
import { createApp } from "./app.js";
import { systemClock } from "./clock.js";
import { connectDatabase } from "./db/client.js";
import { authConfigFromEnv, requireEnv } from "./env.js";

const root = path.resolve(import.meta.dirname, "../..");
const port = Number(process.env.PORT ?? 3000);

const { db } = connectDatabase(requireEnv("DATABASE_URL"));
const vite = await createViteServer({
  configFile: path.join(root, "vite.config.ts"),
  server: { middlewareMode: true },
  appType: "spa",
});

const server = express();
server.use(createApp({ db, clock: systemClock, auth: authConfigFromEnv() }));
// Landing page first: Vite's SPA fallback would otherwise answer "/" with the app.
server.use(express.static(path.join(root, "landing")));
server.use(vite.middlewares);

server.listen(port, () => {
  console.log(`Freeflow dev server: http://localhost:${port} (app at /app)`);
});

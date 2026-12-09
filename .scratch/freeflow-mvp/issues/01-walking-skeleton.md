# 01: Walking skeleton: repo, test harness, first deploy

**What to build:** The thinnest working Freeflow that goes from a local test run to a live URL. One TypeScript repo containing an Express API built by an app factory that receives its dependencies (the database and a clock), a React + Vite app shell served at `/app`, and a placeholder landing page at `/` in its own folder, with "Sign up", "Log in" and "Try the demo" links pointing into the app. Postgres runs locally through Docker Compose and in production on Neon, with Drizzle managing the schema through migrations. An `/api/health` endpoint proves the API is up and reaches the database. It is deployed to Vercel Hobby: the landing page and the app as static assets, and Express as one Vercel Function under `/api`.

This ticket sets up the conventions every later ticket follows: the app factory, the controllable clock, a clean database for each test run, one JSON error shape (machine-readable code plus human message), and how money (whole numbers in the smallest currency unit) and time are handled.

**Blocked by:** None (can start immediately)

**Status:** done (deployed and verified at https://freeflow-inventory-app.vercel.app on 2026-12-09)

**Human steps: stop and ask the user when you reach them.** The user sets these up themselves and asked to be told when the time comes:
1. Install a Docker tool (Docker Desktop, OrbStack or Colima, all free for personal use) so that `docker compose up` can run Postgres locally. This is needed before the first API test against a database.
2. Create a Neon project on the free plan and provide its connection string as an environment variable. This is needed before deploying.
3. Create the Vercel Hobby project linked to the repo and add the Neon environment variable. This is needed for the first deploy.

The user does all `git push`es. The agent only commits.

- [x] `docker compose up` starts a local Postgres, and one command applies the Drizzle migrations to it
- [x] The Express app is created by a factory that takes the database and a clock. The Vercel entry point, the local dev server and the tests all use the same factory
- [x] Vitest + Supertest tests run against the Docker Postgres with a clean database, and a test for `/api/health` passes
- [x] Tests can set "now" through the injected clock, and no production code reads the system time directly
- [x] Unknown `/api` routes and thrown errors return the standard JSON error shape
- [x] Playwright runs one smoke test: the landing page loads and its "Log in" link reaches the `/app` shell
- [x] The landing page lives in its own folder, separate from the app's code, so a separate design agent can own it
- [x] Tailwind and shadcn/ui are set up in the app shell, which is usable on phone-sized screens
- [x] Locally the API uses a normal Postgres connection, and in production it uses Neon's serverless driver
- [x] The deployed Vercel URL serves the landing page at `/`, the app shell at `/app` and a working `/api/health`, with no CORS
- [x] Everything used is free, with no paid services and nothing that needs a card
- [x] The README explains how to run it locally (Docker, migrations, dev server, tests)

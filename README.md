# Freeflow

Freeflow is a stock manager for small businesses. It shows what's about to run out, what isn't selling, and how much cash is tied up in stock.

> Work in progress. The domain language is in [GLOSSARY.md](GLOSSARY.md) and the architecture decisions are in [docs/adr/](docs/adr/).

## Stack

- **API:** Express 5 + TypeScript. On Vercel it runs as one Function under `/api`.
- **App:** React 19 + Vite at `/app`, styled with Tailwind 4 and shadcn/ui.
- **Landing page:** static files in `landing/`, served at `/`.
- **Database:** Postgres through Drizzle. It runs in Docker locally and on Neon in production.
- **Tests:** Vitest + Supertest against a real Postgres, and Playwright for browser journeys.

## Running it locally

You need Node 22+ and a running Docker (Docker Desktop, OrbStack or Colima).

```bash
npm install
cp .env.example .env      # local database URLs
npm run db:up             # start Postgres in Docker (port 5433)
npm run db:migrate        # apply migrations to the dev database
npm run dev               # http://localhost:3000: landing at /, app at /app, API at /api
```

## Tests

```bash
npm test                  # API tests; they recreate the freeflow_test database on every run
npm run test:e2e          # Playwright journeys against a production build (desktop and phone)
npm run typecheck
```

API tests build the real app through `createApp({ db, clock, auth })`, with a clock the tests control, so time-based rules can be tested by moving "now".

## Conventions

- **Time:** server code gets the current time only from the injected `Clock` (`systemClock` in production), never from `new Date()`.
- **Money:** stored and sent as whole numbers in the currency's smallest unit (cents for EUR or USD). It's formatted only for display.
- **Errors:** every API error is `{ "error": { "code", "message" } }`. `code` is stable and machine-readable, and `message` is for people.
- **Imports:** server code runs as plain Node ESM on Vercel, so relative imports end in `.js`. `tsconfig.server.json` enforces this.

## Deploying (Vercel + Neon)

1. Create a Neon project (free plan) and copy its **pooled** connection string.
2. Apply migrations to it once, and again after each schema change: `DATABASE_URL="<neon pooled url>" npm run db:migrate`.
3. Import the repo into Vercel (Hobby). Leave the framework preset as "Other", since `vercel.json` already sets the build. Add these environment variables:
   - `DATABASE_URL`: the same Neon pooled URL.
   - `BETTER_AUTH_SECRET`: a new random secret, made with `node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"`.
   - `BETTER_AUTH_URL`: the app's public URL, e.g. `https://freeflow-inventory-app.vercel.app`.

## Other scripts

| Script | What it does |
| --- | --- |
| `npm run build` | Builds the app into `dist/app` and copies the landing page into `dist/` |
| `npm run preview` | Serves the production build locally on port 4173 |
| `npm run db:generate` | Generates a migration from changes to the Drizzle schema |
| `npm run db:down` | Stops the local Postgres |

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

API tests build the real app through `createApp({ db, clock })`, with a clock the tests control, so time-based rules can be tested by moving "now".

## Other scripts

| Script | What it does |
| --- | --- |
| `npm run build` | Builds the app into `dist/app` and copies the landing page into `dist/` |
| `npm run preview` | Serves the production build locally on port 4173 |
| `npm run db:generate` | Generates a migration from changes to the Drizzle schema |
| `npm run db:down` | Stops the local Postgres |

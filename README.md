# Freeflow

[![Tests](https://github.com/madebyandre/freeflow-inventory-app/actions/workflows/tests.yml/badge.svg)](https://github.com/madebyandre/freeflow-inventory-app/actions/workflows/tests.yml)

**Stock is cash that can't move.** Freeflow is a stock manager for small businesses that answers three questions a spreadsheet can't answer quickly:

1. **What am I about to run out of?** Low Stock, Out of Stock first.
2. **What isn't selling?** Dead Stock, with the most cash tied up first.
3. **How much money is sitting on my shelves, and which Products earn the most?** Stock Value, and top sellers ranked by Margin rather than by units.

**[Try the live demo](https://freeflow-inventory-app.vercel.app/app/demo)**: no sign-up. Every visitor gets their own Business with 31 Products and six months of Stock Movements. It's deleted after 24 hours.

![The dashboard: Stock Value, Low Stock, Dead Stock and Margin](docs/screenshots/dashboard.png)

<p>
  <img src="docs/screenshots/dashboard-phone.png" alt="The dashboard on a phone" width="260" />
  <img src="docs/screenshots/record-phone.png" alt="Recording an Out on a phone" width="260" />
</p>

## What it does

- **Record every change to stock** as a permanent Stock Movement: an **In** (bought, at its Unit Cost), an **Out** (sold, at its Unit Sale Price) or an **Adjustment** (with a reason). Movements can never be edited or deleted. A mistake is fixed with another Movement, so the history is a trustworthy audit trail.
- **See cash, not just counts.** Stock Value, Low Stock, Dead Stock (with a per-Business window) and Margin per Product over 7, 30, 90 days or a custom range. Each Out stores the Cost Price at the time of the sale, so past Margin never changes when prices do.
- **Admins and Staff.** Admins manage Products, Users and settings. Staff record Movements. The server enforces this on every endpoint, and a Business can never see another Business's data.
- **Import and export.** Import Products from a CSV with a preview first (create, update or error per row, applied all or nothing), and export the filtered Movement history as a CSV.
- **Phone first and accessible.** Every page is checked with axe and fits a 375 px screen.

The words used in the code and the interface are defined in [GLOSSARY.md](GLOSSARY.md). The decisions behind the design are in [docs/adr/](docs/adr/):

- [0001 Stock Movements are an immutable ledger](docs/adr/0001-stock-movements-are-an-immutable-ledger.md)
- [0002 Stock Value uses the current Cost Price](docs/adr/0002-stock-value-uses-current-cost-price.md)
- [0003 Postgres, not MongoDB](docs/adr/0003-postgres-not-mongodb.md)
- [0004 Freeflow owns the Business model, Better Auth only handles passwords and sessions](docs/adr/0004-own-business-model-not-better-auth-organizations.md)

## Architecture

```
Browser ──► Vercel CDN ──► /            landing page (static, landing/)
                       └─► /app/*       React 19 + Vite single-page app, Tailwind 4 + shadcn/ui
         └► /api/*  ──►  one Vercel Function running Express 5
                              ├─ Better Auth (server API only): password hashing and sessions
                              ├─ Stock Ledger: the only code that writes Movements and On-hand Quantity
                              ├─ Insights: Stock Value, Low Stock, Dead Stock, Margin
                              └─ Drizzle ──► Postgres on Neon
```

- **One domain, no CORS.** The API and the app share an origin, so the session cookie just works.
- **The Stock Ledger is the deep module.** Recording a Movement locks the Product row, checks that On-hand Quantity stays at or above zero, appends the Movement and updates the stored quantity in one transaction. Two Users selling the last unit at the same moment can't both succeed.
- **Everything that depends on time uses an injected clock.** The app is built by a factory that receives its database and a clock, so tests move time to check Dead Stock, Margin periods, demo expiry and rate limits.
- **Money is stored as whole numbers** in the currency's smallest unit, never as floating point. A Business starts in US dollars, and an Admin can switch currency in Settings. Amounts are relabelled, not converted, so only currencies with the same number of decimals are offered.
- **Free to run.** Vercel Hobby and Neon's free plan, no card. The demo caps (24-hour lifetime, 3 starts per IP address per hour, 100 live demos, and 60 Products, 4 Users and 2,000 Stock Movements in each) keep it inside Neon's free storage. The start limits are counted in Postgres because serverless instances share no memory.

## Testing

- **The HTTP API** is the main test seam: Vitest + Supertest against a real Postgres, with a controllable clock. Tests behave like a client, so refactoring the inside never breaks them. They cover the ledger rules, a concurrency test for the last unit, every Insights figure including its boundaries, permissions, Business isolation, CSV import and the demo limits.
- **Browser journeys** with Playwright, on a desktop and a phone profile, including an axe accessibility check of every page.
- **On every push**, GitHub Actions runs the typecheck and both suites against a fresh Postgres.

## Running it locally

You need Node 22+ and a running Docker (Docker Desktop, OrbStack or Colima).

```bash
npm install
cp .env.example .env      # local database URLs
npm run db:up             # start Postgres in Docker (port 5433)
npm run db:migrate        # apply migrations to the dev database
npm run dev               # http://localhost:3000: landing at /, app at /app, API at /api
```

## Running the tests

```bash
npm test                  # API tests; they recreate the freeflow_test database on every run
npm run test:e2e          # Playwright journeys and accessibility checks against a production build (desktop and phone)
                          # (first deletes demo Businesses from your local dev database)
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
   Choose the region closest to your users. `vercel.json` runs the API Function in Frankfurt (`fra1`), so pick Neon's Frankfurt region (AWS `eu-central-1`), or change `regions` in `vercel.json` to match yours. A Function far from its database pays a network round trip on every query, which makes every page slow.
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

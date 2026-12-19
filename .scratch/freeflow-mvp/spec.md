# Spec: Freeflow MVP

Status: ready-for-agent

## Problem Statement

A small business owner doesn't know how much cash is sitting on their shelves. They keep reordering Products that don't sell, find out a bestseller has run out only when a customer asks for it, and can't say which Products actually earn them money. Stock is cash that can't move: the longer it sits, the longer the business's cash cycle gets. Spreadsheets or memory can't answer three questions reliably and quickly:

1. What am I about to run out of?
2. What isn't selling?
3. How much money is tied up in stock, and which Products earn the most?

A second audience matters too. Freeflow is a portfolio piece, so a visitor (a recruiter or another developer) needs to see it working within seconds, without signing up and without the owner paying for hosting.

## Solution

Freeflow is a responsive web app where a Business records every change to its stock as a permanent **Stock Movement** (**In**, **Out** or **Adjustment**) and gets a dashboard built on cash:

- **Stock Value**: the cash tied up in stock right now.
- **Low Stock**: Products at or below their **Reorder Point**, Out of Stock first, then furthest below.
- **Dead Stock**: Products with stock on hand and no Out within the Business's **Dead Stock Window**, most cash tied up first.
- **Margin**: the money each Product actually earned over a chosen period, and top sellers ranked by Margin rather than by units.

An **Admin** manages the catalogue (by hand or by CSV import), the Users and the settings. **Staff** record Movements. Every Movement shows who made it, and the full history can be filtered and exported. A public landing page leads to sign-up, log-in and **"Try the demo"**, which gives each visitor their own **Demo Business** filled with realistic sample data.

Language follows `GLOSSARY.md`. The relevant decisions are ADR-0001 (Stock Movements are a permanent record that can't be edited), ADR-0002 (Stock Value uses the current Cost Price) and ADR-0003 (Postgres, not MongoDB).

## User Stories

### Visitor and sign-up

1. As a visitor, I want a landing page that explains what Freeflow does, so that I can decide whether it's worth trying.
2. As a visitor, I want a "Try the demo" button, so that I can explore a working app without creating an account.
3. As a demo visitor, I want my own Demo Business filled with about 30 Products and roughly 6 months of Stock Movements, so that the dashboard shows Low Stock, Dead Stock and Margin right away.
4. As a demo visitor, I want to be signed in as the demo's Admin, so that I can try every feature, including importing, archiving and managing Users.
5. As a demo visitor, I want my changes to stay out of other visitors' demos, so that what I see is consistent and nobody can break the demo for others.
6. As a demo visitor, I want a clear "Demo is busy, try again later" message when the demo limits are reached, so that I understand why I can't start one.
7. As a demo visitor, I want a visible indicator that I'm in a demo, with a link to sign up, so that I know the data is temporary.
8. As a business owner, I want to sign up with my Business name, currency, email and password, so that I get my own Business with me as its Admin.
9. As a business owner, I want my Business's currency to start as US dollars and to change it in Settings, so that every price and total is shown in the currency I use. Changing it relabels amounts without converting them, and only currencies with the same number of decimals are offered, so no amount changes size.
10. As a User, I want to log in and log out, so that only people I trust can see and change my stock.
11. As a User, I want to stay logged in between visits on the same device, so that I don't have to sign in every time.

### Users and roles

12. As an Admin, I want to create a Staff User by entering their email and a temporary password, so that my team can record Movements without me setting up email.
13. As a Staff User, I want to be made to change my temporary password the first time I sign in, so that only I know my password.
14. As an Admin, I want to reset a Staff User's password to a new temporary one, so that someone who forgot their password can get back in.
15. As an Admin, I want to deactivate a User, so that someone who has left can no longer sign in while their Movements still show their name.
16. As an Admin, I want to reactivate a deactivated User, so that a returning team member keeps their history.
17. As an Admin, I want to change a User between Admin and Staff, so that I can hand over or share management.
18. As an Admin, I want Freeflow to stop me demoting or deactivating the last active Admin, so that my Business is never left without anyone who can manage it.
19. As a Staff User, I want pages and actions I'm not allowed to use (creating and editing Products, Users, settings, import) to be hidden from me, so that the app stays simple for me.
20. As a business owner, I want the server to refuse Staff actions that only Admins may take, even if someone calls the API directly, so that the permissions are real.
21. As a business owner, I want no other Business to be able to see or change my data, so that my numbers stay private.

### Products

22. As an Admin, I want to create a Product with a SKU, name, Category, Cost Price, Sale Price and Reorder Point, so that I can start tracking it.
23. As an Admin, I want SKUs to be unique within my Business, so that every code points to exactly one Product.
24. As an Admin, I want to edit a Product's details, including its SKU, so that I can fix mistakes and adopt a new code without losing its history.
25. As an Admin, I want suggestions from the Categories I already use when I type one, so that I don't end up with both "Drink" and "Drinks".
26. As an Admin, I want to set a Product's Cost Price by hand, so that a new Product has a cost before any In is recorded.
27. As a User, I want a Product list I can search by SKU or name and filter by Category, showing each Product's On-hand Quantity, so that I can quickly find a Product.
28. As an Admin, I want to archive a Product that has no stock left, so that discontinued Products stop cluttering lists and forms.
29. As an Admin, I want Freeflow to refuse to archive a Product that still has stock, telling me to record an Adjustment or sell it off first, so that cash never disappears from Stock Value without anyone seeing it.
30. As an Admin, I want to see Archived Products and un-archive one, so that I can bring a Product back.
31. As a User, I want Archived Products to remain in the movement history and reports, so that past figures don't change.
32. As a User, I want a Product detail page showing its current figures and its Movements, so that I can see what happened to one Product.

### Stock Movements

33. As a User, I want to record an In with a quantity and the Unit Cost paid, so that stock I receive from a supplier is counted.
34. As a User, I want each In to set the Product's Cost Price to that In's Unit Cost, so that Stock Value reflects what I currently pay.
35. As a User, I want to record an Out with a quantity and a Unit Sale Price that starts at the Product's Sale Price, so that ordinary sales take one step but I can still record discounts.
36. As a User, I want a warning, but no block, when an Out's Unit Sale Price is at or below the Cost Price, so that I can deliberately clear Dead Stock at cost.
37. As a User, I want to record an Adjustment that adds or removes units, with an Adjustment Reason (Damaged, Stock count, Opening stock, Fixing a mistake or Other), so that every change outside buying and selling is explained.
38. As a User, I want Freeflow to require a note when the Adjustment Reason is Other, so that unusual changes are always explained.
39. As a User, I want to add an optional note to any In or Out, so that I can record context such as a supplier or invoice number.
40. As a User, I want Freeflow to reject a Movement that would take On-hand Quantity below zero, and tell me how many units are available, so that the numbers stay honest.
41. As a business owner, I want two Users recording Outs for the same Product at the same moment to never take its stock below zero together, so that the rule holds under real use.
42. As a User, I want quantities to be whole numbers greater than zero (Adjustments choose a direction), so that a typo can't create half a bottle.
43. As a business owner, I want Movements to be permanent once recorded, so that the history is a trustworthy audit trail.
44. As a User, I want to fix a wrong Movement with an Adjustment using the reason "Fixing a mistake", so that I can correct errors without rewriting history.
45. As a User, I want each Movement to record who made it and when, so that I know who to ask about a change.
46. As a User, I want recording a Movement to be fast on my phone, with Products findable by SKU or name, so that I can do it on the shop floor.
47. As a User, I want Archived Products to be unavailable when recording a Movement, so that nobody records stock against a discontinued Product.

### Dashboard

48. As a business owner, I want Stock Value at the top of the dashboard, so that I see straight away how much cash my shelves are holding.
49. As a User, I want a Low Stock list with each Product's On-hand Quantity, Reorder Point and shortfall, Out of Stock Products first and then furthest below, so that I know what to reorder first.
50. As a business owner, I want a Dead Stock list showing each Product's On-hand Quantity, cash tied up and days since its last Out, with the most cash first, so that I know which stock to clear first.
51. As a business owner, I want a Product that has never had an Out to count its Dead Stock days from its first Stock Movement, so that stock that arrived yesterday isn't flagged.
52. As a business owner, I want Products with no stock on hand left out of Dead Stock, so that the list shows only cash actually stuck on the shelf.
53. As an Admin, I want to set the Dead Stock Window in days (default 30), so that "not selling" matches how fast my kind of stock should move.
54. As a business owner, I want Margin per Product for a period I choose (7, 30 or 90 days, or a custom range, default 30), so that I know how much each Product earned.
55. As a business owner, I want top sellers ranked by Margin rather than by units sold, so that I focus on what makes money rather than what moves.
56. As a business owner, I want past Margin to stay the same when I later change a Product's prices, so that history doesn't rewrite itself.
57. As a business owner, I want negative Margin shown clearly, so that I can see where I'm losing money.
58. As a new business owner with no data yet, I want helpful empty states that point me to add or import Products, so that I know what to do first.
59. As a Staff User, I want to see the dashboard, so that I can help spot Low Stock.

### Movement history

60. As a User, I want a list of every Movement, newest first, so that I can review what happened.
61. As a User, I want to filter the history by date range, Product, type (In, Out, Adjustment), User and Adjustment Reason, so that I can find specific Movements.
62. As a User, I want to export the filtered history as a CSV, so that I can analyse it in a spreadsheet or give it to an accountant.
63. As a User, I want the export to contain exactly what my filters show, so that I get what I asked for.
64. As a User, I want the history to load in pages, so that it stays fast with thousands of Movements.

### CSV import

65. As an Admin, I want to import Products from a CSV with the columns sku, name, category, cost_price, sale_price, reorder_point and an optional opening_quantity, so that I can set up my catalogue in one go.
66. As an Admin, I want rows whose SKU already exists to update that Product, so that I can re-import an edited sheet to change many Products.
67. As an Admin, I want opening_quantity on a new SKU to be recorded as an Adjustment with the reason Opening stock, so that even my starting stock has a history.
68. As an Admin, I want an opening_quantity on an existing SKU marked as an error, so that re-importing the same file never doubles my stock.
69. As an Admin, I want a preview before anything is saved, showing which rows will be created, which updated and which have errors and why, so that I can fix the file first.
70. As an Admin, I want the import to apply in full or not at all, so that a failure halfway never leaves my catalogue half-updated.
71. As an Admin, I want to download a CSV template, so that I get the columns right first time.
72. As an Admin, I want a clear message when a file is too large or isn't a valid CSV, so that I know what to change.

### Quality, for a portfolio-grade product

73. As a User on a phone, I want every page to work on a small screen, so that I can use Freeflow anywhere in the shop.
74. As a keyboard or screen-reader User, I want accessible forms, labels, focus states and contrast, so that I can use Freeflow fully.
75. As a User, I want clear, specific error messages when something fails, so that I know how to fix it.
76. As a User, I want money shown in my Business's currency and format, so that figures read naturally.
77. As a developer viewing the portfolio, I want a README with screenshots, the live demo link, the architecture, and links to the glossary and ADRs, so that I can judge the engineering quickly.

## Implementation Decisions

### Shape and hosting

- One TypeScript repository holds an **Express API**, a **React + Vite single-page app** at `/app`, and a separate **landing page** at `/`, kept in its own folder so a separate design agent can own it. The landing page and the app are connected only by links ("Sign up", "Log in", "Try the demo").
- Production runs on **Vercel Hobby** (free). The landing page and the SPA are static assets on Vercel's CDN. The Express app is deployed as **one Vercel Function** that handles `/api/*`, so everything is on one domain with no CORS and session cookies set for that domain.
- The database is **Postgres on Neon's free plan**, accessed through **Drizzle** with the ordinary **node-postgres** driver everywhere: production connects to Neon's pooled connection string, while local development and tests connect to a **Docker Compose** Postgres. (Changed from Neon's serverless driver during ticket 01, with the user's agreement: one driver means identical code in every environment, and the pooled connection supports the Stock Ledger's row-locking transactions.) Docker is used only locally, never for deployment.
- The Express app is built by a **factory that receives its dependencies**: at least the database and a **clock**. Production code never reads the system time directly, so tests can control "now" for Dead Stock, Margin periods, demo expiry and rate limits. The same factory is used by the Vercel entry point, the local dev server and the tests.
- Everything must stay within free plans: no paid services and nothing that needs a card.

### Authentication and accounts

- **Better Auth** handles password hashing and sessions, used only through its server API. Its HTTP routes and its organization plugin aren't used: Freeflow has its own Business table, and each User carries its Business and its role (**Admin** or **Staff**) (ADR-0004).
- Sign-up creates the User, creates a Business (name, currency as an ISO 4217 code, Dead Stock Window = 30) and makes the User its Admin, all in one transaction.
- Each User belongs to exactly one Business in the MVP.
- The app sends no email. Admins create Staff with a temporary password, and those accounts carry a **must-change-password** flag that sends the User to a password change before anything else. Admin password reset sets a new temporary password and turns the flag back on.
- Users are **deactivated, never deleted**: a deactivated User can't sign in, but their name stays on their Movements. The rule that "at least one active Admin always exists" is enforced on the server.
- **Every API request is limited to the signed-in User's Business**: the Business comes from the session, never from the request body or URL. Role checks are enforced on the server for every endpoint that changes data. The permission matrix:
  - Admin and Staff: record Movements, view dashboard, view and export history, view Products.
  - Admin only: create, edit, archive and un-archive Products, CSV import, manage Users, change Business settings.

### Modules

- **Accounts**: Business, Users, roles, settings (Dead Stock Window and currency; the currency defaults to USD and can be changed to one with the same number of decimals). Everything sits on top of Better Auth.
- **Catalogue**: creating, editing, archiving and un-archiving Products; SKU unique within a Business; Category suggestions (distinct Categories in use). Archiving checks that On-hand Quantity is 0.
- **Stock Ledger**: the deep module at the heart of the app. Its main operation, *record a Movement*, takes the Business, the User, the Product, the type, a positive whole-number quantity, and depending on type a Unit Cost (In), a Unit Sale Price (Out) or a direction plus Adjustment Reason (Adjustment), plus an optional note. In one transaction it:
  - locks the Product row,
  - refuses Archived Products,
  - checks the resulting On-hand Quantity is ≥ 0,
  - appends the Movement with a signed quantity change,
  - updates the Product's stored On-hand Quantity,
  - on an In, sets the Product's Cost Price to the Unit Cost,
  - on an Out, stores the Product's Cost Price at that moment on the Movement, so Margin never changes afterwards.

  Movements are append-only. No update or delete operation exists. On-hand Quantity is kept on the Product row as a value derived from the Movements, and it must always equal the sum of the Product's Movements. That makes it a property to test, never a field anything else may write (ADR-0001).
- **Insights**: read-only queries over the Stock Ledger, for one Business at a time:
  - Stock Value = Σ On-hand Quantity × Cost Price over Products that aren't archived (ADR-0002).
  - Low Stock = On-hand Quantity ≤ Reorder Point, Out of Stock first, then ordered by shortfall.
  - Dead Stock = On-hand Quantity > 0 and the last Out (or, if there isn't one, the first Movement) is older than the Dead Stock Window, ordered by cash tied up, with days since last Out.
  - Margin per Product over a period = Σ (Unit Sale Price − stored Cost Price) × quantity over the period's Outs.
  - Top sellers = Products ranked by Margin over the period.
- **Movement History**: a filtered, paged list (date range, Product, type, User, Adjustment Reason), newest first, plus a CSV export of the same filtered list.
- **CSV Import**: two steps over the same validation.
  - **Preview** parses the file and classifies each row as *create*, *update* or *error* (with reasons) without saving anything.
  - **Commit** re-validates and applies everything in one transaction: creating and updating Products, and recording each opening_quantity on a new SKU as an Adjustment with the reason Opening stock, through the Stock Ledger.
  - An opening_quantity on an existing SKU is an error.
  - The upload must fit Vercel's 4.5 MB request limit, and the API refuses larger files with a clear message.
- **Demo limits**: a Demo Business holds at most 60 Products, 4 Users and 2,000 Stock Movements. A sign-up, or a real Business adding Staff, takes back an email a Demo Business's User holds.
- **Demo**: *create a Demo Business*:
  1. Delete Demo Businesses older than 24 hours.
  2. Check the per-IP limit (3 per hour) and the cap on live Demo Businesses (100).
  3. Create a Business flagged as a demo with a generated Admin.
  4. Seed about 30 Products and about 6 months of Movements, so that some Products are Low Stock, some are Dead Stock and Margins vary, including at least one negative.
  5. Start a session.

  Seeding writes Movements whose timestamps are spread over the past, and it's the only code path allowed to do so. The live app has no backdating. Rate-limit counts are stored in Postgres, keyed by a hash of the IP address, because in-memory counters don't survive across serverless function instances.

### Data model (described, not exact)

- **Business**: id, name, currency, Dead Stock Window in days, is-demo flag, created-at.
- **User**: Better Auth's user table plus Business, role (Admin or Staff), must-change-password and deactivated. Better Auth also owns the session and account (password hash) tables.
- **Product**: id, Business, SKU (unique per Business), name, Category (free text), Cost Price, Sale Price, Reorder Point, On-hand Quantity (derived), archived flag, created-at and updated-at.
- **Stock Movement**: id, Business, Product, User, type (In, Out, Adjustment), signed quantity change, Unit Cost (In only), Unit Sale Price and Cost Price at the time of the sale (Out only), Adjustment Reason (Adjustment only), note, created-at. Append-only.
- **Demo rate-limit record**: IP hash and time.
- **Money** is stored as whole numbers in the currency's smallest unit (for example cents), never as floating point. **Quantities** are whole numbers.
- Indexes support the hot queries: Movements by (Business, Product, created-at) and by (Business, created-at), and Products by (Business, SKU).

### API contract (outline)

All JSON under `/api`, scoped to the session's Business:

- Auth: sign-up-with-Business, log in, log out, the current User and Business, change-password, and the demo start. All are Freeflow endpoints that call Better Auth's server API.
- Products: list (search, Category filter, include archived), create, update, archive, un-archive, Category suggestions, detail with recent Movements.
- Movements: record one, list with filters and paging, export CSV with the same filters.
- Insights: dashboard summary (Stock Value, Low Stock, Dead Stock) and Margin for a period.
- Import: preview (upload) and commit.
- Users: list, create Staff, change role, reset password, deactivate and reactivate.
- Settings: read, and update the Dead Stock Window.

Errors use one consistent JSON shape with a machine-readable code and a human message. Examples: insufficient stock including how much is available, SKU taken, archive refused because stock is on hand, forbidden for this role, demo busy.

### Front end

- React SPA with **Tailwind** and **shadcn/ui** components, designed for phones first, with accessible forms and clear empty, loading and error states.
- Pages: Dashboard, Products (list, detail, create/edit, archived), Record Movement, Movement History, Import, Users (Admin), Settings (Admin), Change Password.
- Navigation is filtered by role, the demo shows a banner, and currency formatting follows the Business's currency.

## Testing Decisions

- **Good tests check behaviour you can see from outside, never the internals.** A test makes HTTP requests and checks responses and later reads, exactly as a client would. Tests don't look inside tables, call internal functions or mock the database. Refactoring the inside of a module must not break a test.
- **Seam 1, the main one: the HTTP API.** Tests build the app through the factory with a real Postgres (Docker Compose locally and in CI, with a clean database per test run or per test file) and a **controllable clock**, then drive it with **Supertest** in **Vitest**. This one seam covers:
  - Stock Ledger rules: the non-negative check, Archived Products refused, Cost Price updated on In, Cost Price at the time of sale stored on Out, Movements can't be changed (no endpoint changes or deletes them), and On-hand Quantity always equal to the sum of Movements.
  - **Concurrency**: two Outs fired at the same time for the last units, where exactly one succeeds.
  - Insights figures: Stock Value, Low Stock ordering, Dead Stock including the window boundary, the never-sold case and the exclusion of zero-stock Products, Margin including negative values and staying stable after price changes, and top sellers by Margin over a period, all driven by moving the clock.
  - Permissions: each Admin-only action refused for Staff, the last-Admin rule, and deactivated Users unable to sign in.
  - **Business separation**: no endpoint ever reads or changes another Business's data.
  - CSV import: preview classification, all-or-nothing commit, opening_quantity rules, size limit. Also history filters and an export that matches them.
  - Demo: seeding produces Low Stock, Dead Stock and negative Margin, plus the per-IP limit, the live-demo cap and the 24-hour cleanup, all using the clock.
- **Seam 2: browser journeys** with **Playwright** against the running app, kept to about five:
  - sign up → import a CSV → record an In and an Out → dashboard shows the expected Stock Value, Low Stock and Margin;
  - Try the demo → dashboard populated;
  - Admin creates Staff → Staff signs in, changes password, records a Movement, and can't reach Admin pages;
  - archive refused with stock, then allowed after an Adjustment;
  - history filter and export.
- No separate unit-test seam for pure functions. Domain rules are tested through the API, which keeps the internals free to change.
- **Prior art**: none yet. This is a new repository, and the first tickets set up the test harness (the app factory, Docker Postgres, the clock, a helper that creates a Business with signed-in Admin and Staff Users) that every later test reuses.
- Work proceeds test-first (`/tdd`) at these two seams.

## Out of Scope

- Multiple warehouses or locations, suppliers, purchase orders, barcode scanning, e-commerce or point-of-sale integrations, demand forecasting.
- A Dead Stock deadline per Product (the MVP has one Dead Stock Window per Business).
- FIFO or weighted-average stock valuation (ADR-0002).
- Fractional quantities or units of measure (kg, litres).
- Backdating Movements, editing or deleting Movements, and Movements that cover several Products or whole baskets and receipts.
- Any email: invitations, verification, password reset by email, Low Stock alerts by email.
- Users belonging to several Businesses, custom roles, or permissions finer than Admin/Staff.
- Converting amounts between currencies, changing to a currency with a different number of decimals, and supporting several currencies at once.
- Product images, variants (size or colour), bundles.
- Reports beyond the dashboard and the history export, such as shrinkage by Adjustment Reason or charts over time.
- Docker-based deployment and paid hosting tiers.
- The landing page's visual design, which a separate design agent handles. This spec only fixes where it lives and what it links to.

## Further Notes

- **Free hosting is a hard constraint**: Vercel Hobby, Neon free plan, no card. Every dependency added during implementation must respect it. Neon's free storage is about 0.5 GB, which is why the demo limits and cleanup exist.
- **Portfolio quality is a hard constraint**: the app works well on phones, meets basic accessibility standards, has clear error and empty states, and comes with a README that has screenshots, the live demo link, the architecture, and links to `GLOSSARY.md` and `docs/adr/`.
- Vercel's 4.5 MB request limit caps CSV imports at roughly 20,000–40,000 Products, which is acceptable for the MVP.
- Demo seeding is the only code path that writes Movements with timestamps in the past. Keep that clearly separate from the Stock Ledger's live path, so the "no backdating" rule stays true for real Businesses.
- Things to come back to after the MVP: Dead Stock deadlines per Product, shrinkage reporting by Adjustment Reason, email (invites, password reset, alerts), FIFO valuation, and the stretch goals listed above.

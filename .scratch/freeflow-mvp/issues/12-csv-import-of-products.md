# 12: CSV import of Products

**What to build:** An Admin imports Products from a CSV with the columns `sku`, `name`, `category`, `cost_price`, `sale_price`, `reorder_point` and an optional `opening_quantity`, using a downloadable template. Uploading shows a **preview** where every row is marked as *create* (new SKU), *update* (existing SKU) or *error* (with the reason), and nothing is saved yet. Saving checks everything again and applies it **all or nothing**. An `opening_quantity` on a new SKU is recorded through the Stock Ledger as an Adjustment with the reason Opening stock. On an existing SKU it's an error, so re-importing a file never doubles stock. Files over Vercel's 4.5 MB limit and files that aren't valid CSV get clear messages.

**Blocked by:** 06

**Status:** done (deploy pending)

- [x] A template CSV with the correct headers can be downloaded
- [x] The preview marks rows as create, update or error, with specific error reasons (missing fields, invalid numbers, duplicate SKU within the file, opening_quantity on an existing SKU), and saves nothing
- [x] Saving creates and updates Products and records Opening stock Adjustments for opening quantities on new SKUs
- [x] If any row has an error at save time, nothing is saved
- [x] Importing the same file twice doesn't double On-hand Quantity
- [x] Oversized and invalid files are refused with clear messages
- [x] Staff can't import (refused on the server, hidden in the interface)
- [x] An import only ever affects the signed-in Business
- [x] Playwright journey: sign up → import a CSV → record an In and an Out → the dashboard shows the expected Stock Value, Low Stock and Margin

**Note from ticket 04:** SKUs are unique per Business ignoring case (unique index on `(business_id, lower(sku))`). Match existing SKUs with `lower(sku)` so "abc" and "ABC" update the same Product instead of failing with sku_taken. Category spelling is reused case-insensitively on create and edit; the import should do the same.

## Comments

- API, Admins only, under `/api/imports`, taking the file as a `text/csv` body:
  - `GET /template.csv` is the header row.
  - `POST /preview` returns `{ counts, rows }` and saves nothing. Over 500 rows it returns the first 500 with errors ahead, to stay inside Vercel's response limit.
  - `POST /` re-reads and re-checks the file and applies it in one transaction: `{ created, updated, openingStock }`, or `import_has_errors` with nothing saved.
  - Other errors: `invalid_csv`, `file_too_large` (413, over 4.5 MB; the page also checks before uploading), `import_conflict` (a SKU appeared while saving).
- Choices the ticket didn't settle:
  - A row matching an Archived Product updates it and leaves it archived; the preview says so.
  - An update keeps the SKU's existing spelling.
  - `opening_quantity` 0 means the same as empty.
  - An unknown or repeated column refuses the file, so a mistyped `opening_quantity` isn't silently ignored.
  - Columns are comma-separated and the file UTF-8. Semicolon-separated files are refused with a message saying so.
- The Stock Ledger is now its own module, `src/server/stock/ledger.ts`, used by both recording a Movement and the import.
- Not tried on Vercel and Neon yet: a large file's running time against the function time limit.

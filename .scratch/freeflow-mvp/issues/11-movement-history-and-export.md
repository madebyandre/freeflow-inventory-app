# 11: Movement history with filters and CSV export

**What to build:** Any User can open the Movement history: every Movement of the Business, newest first, loaded in pages. It shows Product, type, quantity change, prices, Adjustment Reason, note, User and time. It can be filtered by date range, Product, type (In, Out, Adjustment), User and Adjustment Reason. **Export to CSV** downloads exactly what the current filters show.

**Blocked by:** 06

**Status:** done (deploy pending)

- [x] The history lists Movements newest first, in pages that stay fast with thousands of Movements
- [x] Each filter works alone and in combination
- [x] The CSV export contains exactly the rows the same filters return (all pages, not just the visible one), with clear column headers and money formatted plainly
- [x] Movements of Archived Products and deactivated Users still appear
- [x] Admins and Staff can both view and export
- [x] Only the signed-in Business's Movements are ever returned or exported
- [x] It works on phones
- [x] Playwright journey: filter the history, then export and check the CSV contents

## Comments

- `src/server/stock/history-routes.ts`, open to Admins and Staff, under `/api/movements`:
  - `GET /` returns `{ movements, nextCursor }`, 50 a page, newest first. Paging is keyset on (time, id), so it stays fast however deep it goes and never repeats or skips a Movement when times tie. Pass `nextCursor` back as `?cursor=`.
  - `GET /export.csv` streams every row the same filters return, in batches of 500 through the same query, so the export can't drift from the list.
  - `GET /filters` lists the Products and Users the filter dropdowns offer, Archived Products and deactivated Users included and marked.
  - Filters: `from`, `to`, `productId`, `type`, `userId`, `reason`, all optional and combinable. A date range is whole UTC days, both ends included, like Margin's custom range.
- CSV: UTF-8 with a byte order mark so Excel opens it correctly, a UTC ISO date, quantity change signed, money as plain decimals in the Business's currency (`8.99`, no symbol), and the Adjustment Reason spelled as on screen. Text people typed (SKU, Product name, note, User name) starting with `=`, `+`, `-`, `@` gets a leading apostrophe so a spreadsheet can't run it as a formula.
- Interface: a History page in the main navigation (`/app/history`), with the filters in the address so a filtered view can be shared. "Load more" fetches the next page. "Export to CSV" uses the filters in the address.
- Tests: `tests/api/movement-history.test.ts` and `tests/e2e/history.spec.ts` (filter, export and check the file; load more), both on desktop and phone.

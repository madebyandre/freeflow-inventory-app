# 12: CSV import of Products

**What to build:** An Admin imports Products from a CSV with the columns `sku`, `name`, `category`, `cost_price`, `sale_price`, `reorder_point` and an optional `opening_quantity`, using a downloadable template. Uploading shows a **preview** where every row is marked as *create* (new SKU), *update* (existing SKU) or *error* (with the reason), and nothing is saved yet. Saving checks everything again and applies it **all or nothing**. An `opening_quantity` on a new SKU is recorded through the Stock Ledger as an Adjustment with the reason Opening stock. On an existing SKU it's an error, so re-importing a file never doubles stock. Files over Vercel's 4.5 MB limit and files that aren't valid CSV get clear messages.

**Blocked by:** 06

**Status:** ready-for-agent

- [ ] A template CSV with the correct headers can be downloaded
- [ ] The preview marks rows as create, update or error, with specific error reasons (missing fields, invalid numbers, duplicate SKU within the file, opening_quantity on an existing SKU), and saves nothing
- [ ] Saving creates and updates Products and records Opening stock Adjustments for opening quantities on new SKUs
- [ ] If any row has an error at save time, nothing is saved
- [ ] Importing the same file twice doesn't double On-hand Quantity
- [ ] Oversized and invalid files are refused with clear messages
- [ ] Staff can't import (refused on the server, hidden in the interface)
- [ ] An import only ever affects the signed-in Business
- [ ] Playwright journey: sign up → import a CSV → record an In and an Out → the dashboard shows the expected Stock Value, Low Stock and Margin

**Note from ticket 04:** SKUs are unique per Business ignoring case (unique index on `(business_id, lower(sku))`). Match existing SKUs with `lower(sku)` so "abc" and "ABC" update the same Product instead of failing with sku_taken. Category spelling is reused case-insensitively on create and edit; the import should do the same.

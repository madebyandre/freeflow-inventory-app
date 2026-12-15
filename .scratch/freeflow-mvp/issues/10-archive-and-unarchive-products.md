# 10: Archive and un-archive Products

**What to build:** An Admin archives a Product that's no longer stocked. Archiving is refused while the Product still has stock, with a message saying to record an Adjustment or sell the stock first. Once On-hand Quantity is 0 it goes through. Archived Products are hidden from the Product list, can't be chosen when recording a Movement, and don't count on the dashboard (Stock Value, Low Stock or the Product count that decides its empty state), but they stay in the Movement history and reports. An Archived Products view lets the Admin un-archive one.

**Blocked by:** 06

**Status:** done (deploy pending)

- [x] Archiving a Product with On-hand Quantity above 0 is refused with a specific error and a helpful message
- [x] Archiving a Product with On-hand Quantity 0 succeeds
- [x] Archived Products are left out of the default Product list and appear in the Archived Products view
- [x] Recording any Movement against an Archived Product is refused
- [x] Archived Products still appear in their past Movements and in Margin for periods when they sold
- [x] An Admin can un-archive a Product, and it goes back to the list
- [x] The dashboard leaves Archived Products out of Stock Value, Low Stock and its Product count (`src/server/insights/dashboard-routes.ts`). An Archived Product always has On-hand Quantity 0, so without the filter every one would show as Low Stock
- [x] Staff can't archive or un-archive (refused on the server, hidden in the interface)
- [x] Playwright journey: archiving is refused while there's stock, then allowed after a removing Adjustment

## Comments

- `product.archived_at` (migration 0006) is null while a Product is in use. `POST /api/products/:id/archive` and `/unarchive` are Admin-only. Archiving locks the Product row like a Movement does, so stock can't arrive between the check and the update. With stock on hand it answers 409 `product_has_stock`, with `onHandQuantity` and a message saying to record an Adjustment or sell the stock first. Archiving an already Archived Product just returns it.
- `GET /api/products` leaves Archived Products out; `?archived=true` lists only them. Categories suggested while typing also leave them out. The Product API now returns `archived`.
- Recording any Movement against an Archived Product answers 409 `product_archived`.
- The dashboard's Stock Value, Low Stock and Product count skip Archived Products. Dead Stock needs stock on hand, so it never includes one. Margin and the Movement history still include them.
- Interface: Admins get "Archive Product" / "Un-archive Product" on the Product page and an "Archived Products" view (`/app/products/archived`, Admin-only) linked from the Products page. Staff see neither. An Archived Product's page hides "Record stock", and its record URL redirects back to the Product.
- Tests: `tests/api/archive-products.test.ts` and `tests/e2e/archive-products.spec.ts` (desktop and phone).

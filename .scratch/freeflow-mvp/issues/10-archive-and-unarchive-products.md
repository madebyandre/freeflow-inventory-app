# 10: Archive and un-archive Products

**What to build:** An Admin archives a Product that's no longer stocked. Archiving is refused while the Product still has stock, with a message saying to record an Adjustment or sell the stock first. Once On-hand Quantity is 0 it goes through. Archived Products are hidden from the Product list, can't be chosen when recording a Movement, and don't count on the dashboard (Stock Value, Low Stock or the Product count that decides its empty state), but they stay in the Movement history and reports. An Archived Products view lets the Admin un-archive one.

**Blocked by:** 06

**Status:** ready-for-agent

- [ ] Archiving a Product with On-hand Quantity above 0 is refused with a specific error and a helpful message
- [ ] Archiving a Product with On-hand Quantity 0 succeeds
- [ ] Archived Products are left out of the default Product list and appear in the Archived Products view
- [ ] Recording any Movement against an Archived Product is refused
- [ ] Archived Products still appear in their past Movements and in Margin for periods when they sold
- [ ] An Admin can un-archive a Product, and it goes back to the list
- [ ] The dashboard leaves Archived Products out of Stock Value, Low Stock and its Product count (`src/server/insights/dashboard-routes.ts`). An Archived Product always has On-hand Quantity 0, so without the filter every one would show as Low Stock
- [ ] Staff can't archive or un-archive (refused on the server, hidden in the interface)
- [ ] Playwright journey: archiving is refused while there's stock, then allowed after a removing Adjustment

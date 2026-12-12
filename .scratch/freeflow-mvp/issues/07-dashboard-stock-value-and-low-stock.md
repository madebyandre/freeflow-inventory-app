# 07: Dashboard: Stock Value and Low Stock

**What to build:** The dashboard opens with **Stock Value**, the cash tied up in stock: On-hand Quantity × current Cost Price, summed over Products that aren't archived (ADR-0002), shown in the Business's currency. Below it, a **Low Stock** list shows Products at or below their Reorder Point with On-hand Quantity, Reorder Point and shortfall, Out of Stock Products first and then furthest below. A new Business sees helpful empty states. Admins and Staff both see the dashboard.

**Blocked by:** 05

**Status:** done (deploy pending)

- [x] Stock Value equals Σ On-hand Quantity × Cost Price over the Business's Products that aren't archived, and is checked against hand-calculated cases (archiving doesn't exist yet; ticket 10 adds the filter)
- [x] Stock Value changes when an In updates the Cost Price
- [x] Low Stock contains exactly the Products whose On-hand Quantity is at or below their Reorder Point, Out of Stock first, then each group by shortfall, largest first
- [x] Figures include only the signed-in Business's data
- [x] Empty states for no Products and no Low Stock
- [x] Staff can see the dashboard
- [x] The dashboard is the app's landing screen and works on phones

## Comments

- `GET /api/dashboard` returns Stock Value, the Product count and Low Stock (`src/server/insights/dashboard-routes.ts`). Archiving doesn't exist yet, so Stock Value sums every Product. Ticket 10 now carries a checkbox for leaving Archived Products out of Stock Value, Low Stock and the Product count.
- Products with the same shortfall are ordered by name. A Product with Reorder Point 0 and nothing on hand counts as Low Stock (0 ≤ 0), as the glossary defines it.

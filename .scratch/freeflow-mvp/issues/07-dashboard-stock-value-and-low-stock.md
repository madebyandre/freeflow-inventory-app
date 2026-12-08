# 07: Dashboard: Stock Value and Low Stock

**What to build:** The dashboard opens with **Stock Value**, the cash tied up in stock: On-hand Quantity × current Cost Price, summed over Products that aren't archived (ADR-0002), shown in the Business's currency. Below it, a **Low Stock** list shows Products at or below their Reorder Point with On-hand Quantity, Reorder Point and shortfall, furthest below first. A new Business sees helpful empty states. Admins and Staff both see the dashboard.

**Blocked by:** 05

**Status:** ready-for-agent

- [ ] Stock Value equals Σ On-hand Quantity × Cost Price over the Business's Products that aren't archived, and is checked against hand-calculated cases
- [ ] Stock Value changes when an In updates the Cost Price
- [ ] Low Stock contains exactly the Products whose On-hand Quantity is at or below their Reorder Point, ordered by shortfall, largest first
- [ ] Figures include only the signed-in Business's data
- [ ] Empty states for no Products and no Low Stock
- [ ] Staff can see the dashboard
- [ ] The dashboard is the app's landing screen and works on phones

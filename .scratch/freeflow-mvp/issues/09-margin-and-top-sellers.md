# 09: Margin and top sellers by Margin

**What to build:** The dashboard shows **Margin** per Product for a selectable period: 7, 30 or 90 days, or a custom date range, with 30 days as the default. Margin = Σ (Unit Sale Price − Cost Price stored at the time of the sale) × quantity over the period's Outs. A **top sellers** list ranks Products by Margin, not by units. Negative Margin is clearly marked. Margin already earned never changes when prices are edited later.

**Blocked by:** 05

**Status:** done (deploy pending)

- [x] Margin per Product matches hand-calculated values, including discounted Outs
- [x] Only Outs within the chosen period count, with the period edges tested using the clock
- [x] The default period is the last 30 days, and 7, 90 and custom ranges work
- [x] Editing a Product's Cost Price or Sale Price, or recording a new In at a different Unit Cost, doesn't change Margin already earned
- [x] Negative Margin (selling below cost) is calculated correctly and clearly marked in the interface
- [x] Top sellers are ranked by Margin, largest first
- [x] Only the signed-in Business's data is included, with an empty state when the period has no Outs
- [x] It works on phones

## Comments

- `GET /api/dashboard/margin` (`src/server/insights/dashboard-routes.ts`), open to Admins and Staff. It takes `?days=7|30|90` (30 when nothing is given) or `?from=YYYY-MM-DD&to=YYYY-MM-DD`, never both. It returns `from`, `to`, `totalMargin` and `products`, each with `unitsSold`, `revenue` and `margin`.
- Presets are the last N × 24 hours, and an Out exactly N days ago still counts, matching the Dead Stock boundary. A custom range is whole UTC days with both ends included, because a Business has no time zone yet. The form says so.
- One list is both "Margin per Product" and "top sellers": every Product with an Out in the period, largest Margin first, then by name. Products without Outs aren't listed. Negative Margin is shown in red and labelled "Sold below cost", and a negative total is marked too.
- Margin reads the `cost_price_at_sale` stored on each Out, so later price edits and new Ins leave it alone (tested).
- The period lives in the dashboard's address (`/app?days=7`, `/app?from=…&to=…`), so it can be shared and the back button works. A hand-edited address with an invalid period falls back to 30 days instead of an error page.
- Browser journey: `tests/e2e/dashboard.spec.ts` records a below-cost Out through the UI, then checks the ranking, the 7-day preset and an empty custom range. The existing dashboard journey's Stock Value checks are now scoped to their region, because "€0.00" also appears in the Margin total.

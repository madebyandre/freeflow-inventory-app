# 09: Margin and top sellers by Margin

**What to build:** The dashboard shows **Margin** per Product for a selectable period: 7, 30 or 90 days, or a custom date range, with 30 days as the default. Margin = Σ (Unit Sale Price − Cost Price stored at the time of the sale) × quantity over the period's Outs. A **top sellers** list ranks Products by Margin, not by units. Negative Margin is clearly marked. Margin already earned never changes when prices are edited later.

**Blocked by:** 05

**Status:** ready-for-agent

- [ ] Margin per Product matches hand-calculated values, including discounted Outs
- [ ] Only Outs within the chosen period count, with the period edges tested using the clock
- [ ] The default period is the last 30 days, and 7, 90 and custom ranges work
- [ ] Editing a Product's Cost Price or Sale Price, or recording a new In at a different Unit Cost, doesn't change Margin already earned
- [ ] Negative Margin (selling below cost) is calculated correctly and clearly marked in the interface
- [ ] Top sellers are ranked by Margin, largest first
- [ ] Only the signed-in Business's data is included, with an empty state when the period has no Outs
- [ ] It works on phones

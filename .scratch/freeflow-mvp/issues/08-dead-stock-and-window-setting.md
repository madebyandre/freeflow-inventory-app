# 08: Dead Stock and the Dead Stock Window setting

**What to build:** The dashboard shows a **Dead Stock** list: Products with On-hand Quantity above zero and no Out during the Business's **Dead Stock Window**. Each row shows On-hand Quantity, the cash tied up (On-hand Quantity × Cost Price) and the days since the last Out, and the most cash comes first. A Product that has never had an Out is judged from its first Stock Movement. Admins edit the Dead Stock Window (in days, default 30) on a Settings page, and Staff can't.

**Blocked by:** 05

**Status:** ready-for-agent

- [ ] Using the clock: a Product whose last Out is older than the window appears, and one whose last Out falls inside it doesn't, with the exact boundary day tested
- [ ] A Product that has never had an Out counts from its first Stock Movement, so one that arrived yesterday isn't Dead Stock
- [ ] Products with On-hand Quantity 0 never appear
- [ ] The list is ordered by cash tied up, largest first, and shows days since the last Out ("never sold" when there isn't one)
- [ ] An Admin can change the Dead Stock Window on the Settings page, and the list follows the new value
- [ ] Staff can't change settings (refused on the server, hidden in the interface)
- [ ] Only the signed-in Business's data is included, with an empty state when there's no Dead Stock

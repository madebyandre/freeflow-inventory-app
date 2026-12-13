# 08: Dead Stock and the Dead Stock Window setting

**What to build:** The dashboard shows a **Dead Stock** list: Products with On-hand Quantity above zero and no Out during the Business's **Dead Stock Window**. Each row shows On-hand Quantity, the cash tied up (On-hand Quantity × Cost Price) and the days since the last Out, and the most cash comes first. A Product that has never had an Out is judged from its first Stock Movement. Admins edit the Dead Stock Window (in days, default 30) on a Settings page, and Staff can't.

**Blocked by:** 05

**Status:** done (deploy pending)

- [x] Using the clock: a Product whose last Out is older than the window appears, and one whose last Out falls inside it doesn't, with the exact boundary day tested
- [x] A Product that has never had an Out counts from its first Stock Movement, so one that arrived yesterday isn't Dead Stock
- [x] Products with On-hand Quantity 0 never appear
- [x] The list is ordered by cash tied up, largest first, and shows days since the last Out ("never sold" when there isn't one)
- [x] An Admin can change the Dead Stock Window on the Settings page, and the list follows the new value
- [x] Staff can't change settings (refused on the server, hidden in the interface)
- [x] Only the signed-in Business's data is included, with an empty state when there's no Dead Stock

## Comments

- `GET /api/dashboard` now also returns `deadStockWindowDays` and `deadStock` (`src/server/insights/dashboard-routes.ts`). Each row carries `cashTiedUp`, `daysSinceLastOut` (null when never sold) and `daysSinceFirstMovement`.
- Boundary: a Product is Dead Stock once its last Out (or, if never sold, its first Stock Movement) is *more than* the window before now. An Out exactly 30 days ago is still inside a 30-day window; one minute later it isn't, and the row reads "30 days since last Out". Days are whole 24-hour periods: a Business has no time zone yet.
- Only an Out resets the count. A fresh In on a Product that hasn't sold doesn't take it off the list.
- `GET /api/settings` is open to anyone signed in; `PATCH /api/settings` is Admin-only. The window is a whole number from 1 to 365 days (`src/shared/settings.ts`). The Settings page also shows the currency, read-only.
- Archived Products always have On-hand Quantity 0, so Dead Stock already leaves them out. Ticket 10 needs no extra filter here.
- The browser journey can't show a populated Dead Stock list, because the live app never backdates. That is covered by the API tests with the clock; the populated list was checked by eye on phone and desktop with backdated local data.

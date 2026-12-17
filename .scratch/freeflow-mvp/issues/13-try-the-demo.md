# 13: Try the demo

**What to build:** "Try the demo" on the landing page gives each visitor their own **Demo Business**, seeded with about 30 Products and about 6 months of realistic Stock Movements. The seed guarantees that some Products are Low Stock, some are Dead Stock, and Margins vary, with at least one negative. The visitor is signed in as the Demo Business's Admin and sees a banner saying it's a demo, with a sign-up link. To protect Neon's free storage, each demo start first deletes Demo Businesses older than 24 hours, then enforces 3 demo starts per IP address per hour and at most 100 live Demo Businesses. When a limit is reached, the visitor sees "Demo is busy, try again later". The limit counts are stored in Postgres (keyed by a hash of the IP address), because in-memory counters don't survive across serverless instances. Seeding is the only code path that may write Movements dated in the past. It must stay separate from the Stock Ledger's live path so that real Businesses can never backdate.

**Blocked by:** 07, 08, 09

**Status:** done (deploy pending)

- [x] Starting a demo creates a separate Demo Business, marked as a demo, and signs the visitor in as its Admin
- [x] The seeded data makes the dashboard show non-empty Low Stock and Dead Stock lists and at least one negative Margin for the default period, checked through the API
- [x] The seeded On-hand Quantities equal the sums of their Movements, and none goes below zero at any point in the seeded history
- [x] Two demo visitors never see each other's data
- [x] Using the clock: Demo Businesses older than 24 hours are deleted when the next demo starts, and newer ones are kept
- [x] A 4th start from the same IP within an hour gets the "demo busy" error, and it works again after an hour
- [x] With 100 live Demo Businesses, a new start gets the "demo busy" error
- [x] Normal Businesses are never deleted by the cleanup
- [x] The demo banner and the sign-up link appear only in Demo Businesses
- [x] Seeding a demo finishes fast enough for a Vercel Function (bulk inserts, not one request per Movement)
- [x] Playwright journey: Try the demo → the dashboard is filled in

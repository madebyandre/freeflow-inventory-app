# 05: Record Ins and Outs (the core of the Stock Ledger)

**What to build:** Any User can record an **In** (a whole-number quantity and the Unit Cost paid) or an **Out** (a whole-number quantity and the Unit Sale Price charged, which starts at the Product's Sale Price), with an optional note. An In sets the Product's Cost Price to its Unit Cost. An Out stores the Product's Cost Price at the time of the sale, so Margin never changes afterwards. A Movement that would take On-hand Quantity below zero is refused, with how many units are available. An Out at or below cost goes through with a warning. Movements are append-only and record who made them and when. On-hand Quantity is stored on the Product, always equals the sum of its Movements, and is changed only inside the Stock Ledger's record-a-Movement transaction, which locks the Product row (ADR-0001). The record form is quick to use on a phone, with Products found by SKU or name.

**Blocked by:** 04

**Status:** done (deploy pending)

- [x] Recording an In increases On-hand Quantity and sets the Cost Price to the Unit Cost
- [x] Recording an Out decreases On-hand Quantity and stores both the Unit Sale Price and the Cost Price at that moment
- [x] An Out that would take On-hand Quantity below zero is refused with an "insufficient stock" error that includes the available quantity
- [x] Concurrency test: two Outs fired at the same time for the last units of a Product, and exactly one succeeds
- [x] Quantities must be whole numbers greater than zero, and anything else is refused
- [x] The API response for an Out at or below the Cost Price carries a warning, and the interface shows it, but the Out is saved
- [x] Each Movement records the User who made it and the time from the injected clock
- [x] After any sequence of Movements, each Product's On-hand Quantity equals the sum of its Movements (a property test through the API)
- [x] Staff and Admins can both record Ins and Outs
- [x] No Business can record Movements against another Business's Products
- [x] The Product detail page lists the Product's Movements
- [x] The record-Movement form is accessible and quick to use on a phone (built; not covered by an automated test, by agreement)

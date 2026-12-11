# 06: Adjustments with an Adjustment Reason

**What to build:** Any User can record an **Adjustment**: a whole-number quantity, a direction (add or remove) and an Adjustment Reason from the fixed list (Damaged, Stock count, Opening stock, Fixing a mistake, Other). A note is required when the reason is Other. Adjustments go through the same Stock Ledger transaction as Ins and Outs, so the non-negative rule applies. A mistake in an earlier Movement is fixed with a "Fixing a mistake" Adjustment. There is no way to edit or delete a Movement.

**Blocked by:** 05

**Status:** done (deploy pending)

- [x] An Adjustment that adds units increases On-hand Quantity, and one that removes units decreases it
- [x] Adjustments need a reason from the fixed list, and anything else is refused
- [x] An Adjustment with the reason Other and no note is refused
- [x] A removing Adjustment that would take On-hand Quantity below zero is refused with the available quantity
- [x] Adjustments don't change the Cost Price
- [x] The API has no endpoint to edit or delete a Movement (a test proves this)
- [x] The record-Movement form offers Adjustment with direction, reason and note, and is accessible on phones
- [x] The Product detail page shows Adjustments with their reason

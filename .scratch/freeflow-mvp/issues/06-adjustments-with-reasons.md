# 06: Adjustments with an Adjustment Reason

**What to build:** Any User can record an **Adjustment**: a whole-number quantity, a direction (add or remove) and an Adjustment Reason from the fixed list (Damaged, Stock count, Opening stock, Fixing a mistake, Other). A note is required when the reason is Other. Adjustments go through the same Stock Ledger transaction as Ins and Outs, so the non-negative rule applies. A mistake in an earlier Movement is fixed with a "Fixing a mistake" Adjustment. There is no way to edit or delete a Movement.

**Blocked by:** 05

**Status:** ready-for-agent

- [ ] An Adjustment that adds units increases On-hand Quantity, and one that removes units decreases it
- [ ] Adjustments need a reason from the fixed list, and anything else is refused
- [ ] An Adjustment with the reason Other and no note is refused
- [ ] A removing Adjustment that would take On-hand Quantity below zero is refused with the available quantity
- [ ] Adjustments don't change the Cost Price
- [ ] The API has no endpoint to edit or delete a Movement (a test proves this)
- [ ] The record-Movement form offers Adjustment with direction, reason and note, and is accessible on phones
- [ ] The Product detail page shows Adjustments with their reason

# Stock Movements are an immutable ledger

On-hand Quantity is never stored as an editable number: it is always the sum of a Product's Stock Movements, and a Movement can't be edited or deleted once recorded. A mistake is fixed by recording an Adjustment. This keeps the movement history a trustworthy audit trail, so Margin, Dead Stock and Stock Value can always be explained from it. The cost is that fixing a mistake takes an extra Movement, and the totals have to be calculated (or cached) instead of read from one field. A Movement that would take On-hand Quantity below zero is rejected.

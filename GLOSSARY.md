# Freeflow

Freeflow is a stock manager for small businesses. It shows what is about to run out, what isn't selling, and how much cash is tied up in stock.

## Language

### Accounts

**Business**:
A company that uses Freeflow to manage its own stock. Each Business has its own Products, Stock Movements and Users, a single currency, and none of its data is visible to any other Business.
_Avoid_: Account, tenant, organisation, company, workspace

**Demo Business**:
A throwaway Business filled with sample Products and Stock Movements, created for one visitor who wants to try Freeflow without signing up.
_Avoid_: Sandbox, test account, guest account

**User**:
A person who signs in to Freeflow on behalf of one Business. Every User is either an Admin or Staff.
_Avoid_: Member, employee, account

**Admin**:
A User who manages the catalogue (creates, edits, imports and archives Products, and sets prices and Reorder Points), the Users and the Business's settings.
_Avoid_: Owner, manager, superuser

**Staff**:
A User who records Stock Movements and can view the dashboard and the movement history, but can't change Products, Users or settings.
_Avoid_: Employee, operator, clerk

### Catalogue

**Product**:
Something the Business stocks and sells, identified by its SKU. It has a name, a Category, a Cost Price, a Sale Price and a Reorder Point.
_Avoid_: Item, article, good

**SKU**:
The Business's own code for a Product, unique within that Business.
_Avoid_: Product code, item number

**Category**:
A free-text label that groups Products, such as "Drinks" or "Cables".
_Avoid_: Type, group, family

**Cost Price**:
What the Business currently pays a supplier for one unit of a Product. An Admin sets it, and each new In replaces it with that In's Unit Cost.
_Avoid_: Purchase price, buy price

**Sale Price**:
The usual price the Business charges a customer for one unit of a Product. An Out can be recorded at a different Unit Sale Price.
_Avoid_: Retail price, selling price, list price

**Reorder Point**:
The On-hand Quantity at or below which a Product needs restocking.
_Avoid_: Minimum stock, threshold, par level

**Archived Product**:
A Product taken out of use, which is only possible when its On-hand Quantity is zero. It is hidden from lists and can't receive new Stock Movements, but stays in the history and reports, and an Admin can un-archive it.
_Avoid_: Deleted product, inactive product, disabled product

### Stock

**Stock Movement**:
A recorded, permanent change to one Product's On-hand Quantity, taking effect when it is recorded. It is an In, an Out or an Adjustment, and it carries the User who made it and an optional note.
_Avoid_: Transaction, stock change, entry

**In**:
A Stock Movement that adds units bought from a supplier, at a recorded Unit Cost.
_Avoid_: Purchase, receipt, restock

**Out**:
A Stock Movement that removes units sold to a customer, at a recorded Unit Sale Price.
_Avoid_: Sale, dispatch

**Adjustment**:
A Stock Movement, positive or negative, that changes On-hand Quantity for something other than buying or selling. It always has an Adjustment Reason.
_Avoid_: Correction, write-off

**Adjustment Reason**:
Why an Adjustment was made, chosen from a fixed list: Damaged, Stock count, Opening stock, Fixing a mistake, or Other (which needs a note).
_Avoid_: Adjustment type, cause

**Unit Cost**:
The price actually paid per unit on a particular In.
_Avoid_: Purchase price

**Unit Sale Price**:
The price actually charged per unit on a particular Out.
_Avoid_: Selling price, actual price

**On-hand Quantity**:
How many whole units of a Product the Business holds right now: the sum of all its Stock Movements. It is never below zero.
_Avoid_: Stock level, inventory count, quantity in stock

### Insights

**Low Stock**:
A Product whose On-hand Quantity is at or below its Reorder Point.
_Avoid_: Shortage. Out of Stock is narrower, not a synonym.

**Out of Stock**:
A Product with On-hand Quantity 0. Because a Reorder Point is never negative, every Out of Stock Product is also Low Stock.
_Avoid_: Sold out, empty

**Shortfall**:
How far a Low Stock Product is below its Reorder Point: Reorder Point minus On-hand Quantity. It is zero for a Product exactly at its Reorder Point.
_Avoid_: Deficit, gap, units missing

**Dead Stock**:
A Product with On-hand Quantity above zero and no Out during the Dead Stock Window. A Product that has never had an Out is judged from its first Stock Movement.
_Avoid_: Slow movers, stale stock, obsolete stock

**Dead Stock Window**:
The number of days without an Out after which a Product counts as Dead Stock. Each Business sets its own, 30 by default.
_Avoid_: Threshold, N, age limit

**Stock Value**:
The cash tied up in stock: On-hand Quantity multiplied by Cost Price, summed across Products.
_Avoid_: Inventory value, stock worth

**Margin**:
The money a Product has actually earned over a period: for each Out, the Unit Sale Price minus the Cost Price at the time of the Out, multiplied by the quantity, then added up. It can be zero or negative when stock is sold at or below cost.
_Avoid_: Profit, markup, margin %

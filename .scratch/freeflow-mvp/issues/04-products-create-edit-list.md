# 04: Products: create, edit, list

**What to build:** An Admin builds the catalogue by hand: creating and editing Products with a SKU, name, Category, Cost Price, Sale Price and Reorder Point. SKUs are unique within a Business and can be edited, because history belongs to the Product, not to the SKU text. When typing a Category, the form suggests the Categories already in use. Every User can see a Product list, searchable by SKU or name and filterable by Category, showing each Product's On-hand Quantity (0 until ticket 05). A Product detail page shows its figures and is where the Movement history will appear later.

**Blocked by:** 03

**Status:** done (deploy pending)

- [x] An Admin can create a Product with every field, and prices are stored as whole numbers in the currency's smallest unit
- [x] Creating or editing a Product with a SKU already used in the same Business is refused with an error saying the SKU is taken. The same SKU in another Business is fine
- [x] An Admin can edit every field, including the SKU
- [x] Category suggestions return the Business's distinct Categories in use
- [x] The Product list can be searched by SKU or name and filtered by Category, and shows On-hand Quantity
- [x] Staff can view the list and detail pages, but creating or editing is refused on the server and hidden in the interface
- [x] One Business can never read or change another Business's Products
- [x] Money is shown in the Business's currency format
- [x] A Business with no Products sees an empty state that points to adding one (and later to importing)
- [x] The forms are accessible and work on phones

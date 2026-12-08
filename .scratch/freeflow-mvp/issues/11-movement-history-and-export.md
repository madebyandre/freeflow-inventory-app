# 11: Movement history with filters and CSV export

**What to build:** Any User can open the Movement history: every Movement of the Business, newest first, loaded in pages. It shows Product, type, quantity change, prices, Adjustment Reason, note, User and time. It can be filtered by date range, Product, type (In, Out, Adjustment), User and Adjustment Reason. **Export to CSV** downloads exactly what the current filters show.

**Blocked by:** 06

**Status:** ready-for-agent

- [ ] The history lists Movements newest first, in pages that stay fast with thousands of Movements
- [ ] Each filter works alone and in combination
- [ ] The CSV export contains exactly the rows the same filters return (all pages, not just the visible one), with clear column headers and money formatted plainly
- [ ] Movements of Archived Products and deactivated Users still appear
- [ ] Admins and Staff can both view and export
- [ ] Only the signed-in Business's Movements are ever returned or exported
- [ ] It works on phones
- [ ] Playwright journey: filter the history, then export and check the CSV contents

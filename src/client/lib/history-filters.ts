/** The filters the Movement history understands, as they appear in its address and in the API's query. */
export const historyFilterNames = ["from", "to", "productId", "type", "userId", "reason"] as const;

/** The query string for the filters in the address, leaving out blank ones. Shared by the page, "Load more" and the CSV export. */
export function historyFilterQuery(params: URLSearchParams): string {
  const query = new URLSearchParams();
  for (const name of historyFilterNames) {
    const value = params.get(name)?.trim();
    if (value) query.set(name, value);
  }
  return query.toString();
}

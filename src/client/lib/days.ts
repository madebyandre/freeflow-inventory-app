/** A number of days for display: "1 day", "30 days". */
export function formatDays(count: number): string {
  return count === 1 ? "1 day" : `${count} days`;
}

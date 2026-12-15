import { defaultMarginPeriodDays, marginPeriodDays } from "../../shared/dashboard";

/** The period the dashboard's Margin covers: a preset number of days, or a custom range of dates. */
export type MarginPeriod = { days: number } | { from: string; to: string };

export const defaultMarginPeriod: MarginPeriod = { days: defaultMarginPeriodDays };

const isoDate = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Reads the period from the dashboard's address (`?days=7` or
 * `?from=2026-03-01&to=2026-03-31`). Anything else, such as a hand-edited
 * address, falls back to the default rather than an error page.
 */
export function marginPeriodFromUrl(params: URLSearchParams): MarginPeriod {
  const from = params.get("from");
  const to = params.get("to");
  if (from && to && isoDate.test(from) && isoDate.test(to) && from <= to) return { from, to };
  const days = Number(params.get("days"));
  if ((marginPeriodDays as readonly number[]).includes(days)) return { days };
  return defaultMarginPeriod;
}

/** The query string for the period, used both by the dashboard's address and the API. */
export function marginQueryString(period: MarginPeriod): string {
  return new URLSearchParams("days" in period ? { days: String(period.days) } : period).toString();
}

const dateFormat = new Intl.DateTimeFormat("en", {
  dateStyle: "medium",
  timeZone: "UTC",
});

/** How the period reads in a sentence: "the last 30 days" or "Mar 2, 2026 – Mar 3, 2026". */
export function describeMarginPeriod(period: MarginPeriod): string {
  if ("days" in period) return `the last ${period.days} days`;
  const from = dateFormat.format(new Date(`${period.from}T00:00:00Z`));
  if (period.from === period.to) return from;
  return `${from} – ${dateFormat.format(new Date(`${period.to}T00:00:00Z`))}`;
}

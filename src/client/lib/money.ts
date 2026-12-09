// Money in the API is a whole number in the currency's smallest unit
// (cents for EUR or USD, yen for JPY). These helpers convert for display and input.

function formatter(currency: string) {
  return new Intl.NumberFormat("en", { style: "currency", currency });
}

/** How many decimal places the currency uses: 2 for EUR, 0 for JPY. */
export function currencyDigits(currency: string): number {
  return formatter(currency).resolvedOptions().maximumFractionDigits ?? 2;
}

/** Formats an amount for display, such as "€8.99". */
export function formatMoney(minor: number, currency: string): string {
  return formatter(currency).format(minor / 10 ** currencyDigits(currency));
}

/** The amount as a person types it, such as "8.99", for an edit form. */
export function toMoneyInput(minor: number, currency: string): string {
  const digits = currencyDigits(currency);
  return (minor / 10 ** digits).toFixed(digits);
}

/**
 * Reads an amount someone typed ("8.99", "8,99" or "8") as minor units, or
 * undefined when it isn't a plain amount with at most the currency's decimals.
 */
export function parseMoney(text: string, currency: string): number | undefined {
  const digits = currencyDigits(currency);
  const pattern = digits > 0 ? new RegExp(`^(\\d+)(?:[.,](\\d{1,${digits}}))?$`) : /^(\d+)$/;
  const match = text.trim().match(pattern);
  if (!match) return undefined;
  const fraction = (match[2] ?? "").padEnd(digits, "0");
  return Number(match[1]) * 10 ** digits + Number(fraction || 0);
}

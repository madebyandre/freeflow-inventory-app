import { currencyDigits } from "@/lib/money";

/** The currency a new Business starts with. */
export const defaultCurrency = "USD";

/**
 * The currencies to choose from as { code, label }, sorted by code. Pass
 * `decimals` to list only the currencies with that many decimal places.
 */
export function currencyOptions(decimals?: number): { code: string; label: string }[] {
  const names = new Intl.DisplayNames(["en"], { type: "currency" });
  return Intl.supportedValuesOf("currency")
    .filter((code) => decimals === undefined || currencyDigits(code) === decimals)
    .map((code) => ({ code, label: `${code} — ${names.of(code) ?? code}` }))
    .sort((a, b) => a.code.localeCompare(b.code));
}

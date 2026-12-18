import { currencyCodes } from "../../shared/currencies";
import { currencyDigits } from "@/lib/money";

export { defaultCurrency } from "../../shared/currencies";

/**
 * The currencies to choose from as { code, label }, sorted by code. Pass
 * `decimals` to list only the currencies with that many decimal places.
 */
export function currencyOptions(decimals?: number): { code: string; label: string }[] {
  const names = new Intl.DisplayNames(["en"], { type: "currency" });
  return currencyCodes
    .filter((code) => decimals === undefined || currencyDigits(code) === decimals)
    .map((code) => ({ code, label: `${code} — ${names.of(code) ?? code}` }))
    .sort((a, b) => a.code.localeCompare(b.code));
}

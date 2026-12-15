/** Turns rows of cells into CSV text (RFC 4180): quotes only where needed, CRLF between rows. */
export function csvRow(cells: (string | number | null)[]): string {
  return `${cells.map(csvCell).join(",")}\r\n`;
}

function csvCell(cell: string | number | null): string {
  if (cell === null) return "";
  const text = String(cell);
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

/**
 * Text someone typed, made safe to open in a spreadsheet: a cell starting with
 * `=`, `+`, `-`, `@` or a tab could run as a formula, so it gets a leading apostrophe.
 */
export function safeText(text: string | null): string | null {
  return text !== null && /^[=+\-@\t\r]/.test(text) ? `'${text}` : text;
}

/** An amount in the currency's smallest unit as plain digits, such as 899 → "8.99" (EUR) or 899 → "899" (JPY). */
export function plainAmount(minor: number | null, currency: string): string | null {
  if (minor === null) return null;
  const digits = new Intl.NumberFormat("en", { style: "currency", currency }).resolvedOptions().maximumFractionDigits ?? 2;
  return (minor / 10 ** digits).toFixed(digits);
}

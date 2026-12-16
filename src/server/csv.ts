import { currencyDecimals } from "./money.js";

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
  const digits = currencyDecimals(currency);
  return (minor / 10 ** digits).toFixed(digits);
}

/** Thrown when text can't be read as CSV. The message is for the person who made the file. */
export class CsvSyntaxError extends Error {}

/**
 * Reads CSV text (RFC 4180) into rows of cells. Accepts CRLF or LF, and quoted
 * cells containing commas, quotes or line breaks. A quote inside an unquoted
 * cell (`5" cable`) is kept as typed.
 */
export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  // A quoted cell, an unquoted cell or a separator, always matched where the last one ended.
  const token = /"((?:[^"]|"")*)"|([^,\r\n"][^,\r\n]*)|(,|\r\n|\n|\r)/y;
  let cell: string | null = null;
  while (token.lastIndex < text.length) {
    const at = token.lastIndex;
    const match = token.exec(text);
    if (!match) throw new CsvSyntaxError(`The quote on row ${rows.length + 1} is never closed.`);
    const [, quoted, plain, separator] = match;
    if (separator === undefined) {
      if (cell !== null) {
        throw new CsvSyntaxError(`Row ${rows.length + 1} has text after a closing quote. Double any quote inside a value.`);
      }
      cell = quoted === undefined ? plain! : quoted.replace(/""/g, '"');
      continue;
    }
    row.push(cell ?? "");
    cell = null;
    if (separator !== ",") {
      rows.push(row);
      row = [];
    }
    // A final comma means one more, empty, cell.
    else if (token.lastIndex === text.length) row.push("");
  }
  if (cell !== null) row.push(cell);
  if (row.length > 0) rows.push(row);
  return rows;
}

import { type ImportColumn, importColumns } from "../../shared/import.js";
import { CsvSyntaxError, parseCsv } from "../csv.js";
import { AppError } from "../errors.js";
import { productFields } from "./product-fields.js";

/** One row of an import file, read and checked on its own and against the rest of the file. */
export interface FileRow {
  /** The row's number as a spreadsheet shows it: the header is row 1. */
  row: number;
  sku: string;
  name: string;
  /** The Product's details, or undefined when something is wrong with them. */
  fields?: ReturnType<typeof productFields.parse>;
  openingQuantity: number | null;
  errors: string[];
}

const maxOpeningQuantity = 1_000_000;

/** The import column each Product field is read from. */
const fieldColumns = {
  sku: "sku",
  name: "name",
  category: "category",
  costPrice: "cost_price",
  salePrice: "sale_price",
  reorderPoint: "reorder_point",
} as const satisfies Record<string, ImportColumn>;

/**
 * Reads an uploaded file into its rows. A file that can't be read at all is
 * refused with `invalid_csv`; a bad row only carries its own errors.
 * `decimals` is how many the Business's currency has.
 */
export function readImportFile(body: unknown, decimals: number): FileRow[] {
  const [header, ...records] = toCells(body);
  const columns = readHeader(header!);

  const rows = records.flatMap((cells, index) =>
    cells.every((cell) => cell.trim() === "") ? [] : [readRow(cells, index + 2, columns, decimals)],
  );
  if (rows.length === 0) throw invalidCsv("The file has no Products. Add rows under the header.");
  markRepeatedSkus(rows);
  return rows;
}

function toCells(body: unknown): string[][] {
  if (!Buffer.isBuffer(body)) throw invalidCsv("Upload a CSV file.");
  let text: string;
  try {
    text = new TextDecoder("utf-8", { fatal: true }).decode(body);
  } catch {
    throw invalidCsv("This isn't a readable CSV file. Save it as CSV UTF-8 and upload it again.");
  }
  if (text.includes("\0")) throw invalidCsv("This isn't a readable CSV file. Save it as CSV UTF-8 and upload it again.");
  if (text.trim() === "") throw invalidCsv("The file is empty.");
  try {
    return parseCsv(text);
  } catch (error) {
    if (error instanceof CsvSyntaxError) throw invalidCsv(error.message);
    throw error;
  }
}

function readHeader(header: string[]): ImportColumn[] {
  const names = header.map((cell) => cell.trim().toLowerCase());
  if (names.length === 1 && names[0]!.includes(";")) {
    throw invalidCsv("The columns must be separated by commas, not semicolons.");
  }
  const unknown = names.find((name) => !(importColumns as readonly string[]).includes(name));
  if (unknown !== undefined) {
    throw invalidCsv(`Unknown column "${unknown}". The columns are ${importColumns.join(", ")}.`);
  }
  const repeated = names.find((name, index) => names.indexOf(name) !== index);
  if (repeated !== undefined) throw invalidCsv(`The column ${repeated} appears more than once.`);
  const missing = importColumns.filter((column) => column !== "opening_quantity" && !names.includes(column));
  if (missing.length > 0) {
    throw invalidCsv(`The file is missing these columns: ${missing.join(", ")}. Download the template to see them all.`);
  }
  return names as ImportColumn[];
}

function readRow(cells: string[], row: number, columns: ImportColumn[], decimals: number): FileRow {
  const value = (column: ImportColumn) => cells[columns.indexOf(column)]?.trim() ?? "";
  const base = { row, sku: value("sku"), name: value("name"), openingQuantity: null };

  // Too few cells, or extra ones with something in them, would shift values into the wrong columns.
  if (cells.length < columns.length || cells.slice(columns.length).some((cell) => cell.trim() !== "")) {
    return { ...base, errors: [`This row has ${cells.length} values, but the header has ${columns.length} columns.`] };
  }

  const errors: Partial<Record<ImportColumn, string>> = {};
  const amount = (column: ImportColumn) => {
    const typed = value(column);
    if (typed === "") return undefined;
    const pattern = decimals === 0 ? /^\d+$/ : new RegExp(`^\\d+(\\.\\d{1,${decimals}})?$`);
    if (!pattern.test(typed)) {
      errors[column] = decimals === 0 ? "Use a whole number such as 450." : `Use a plain number such as ${(4.5).toFixed(decimals)}.`;
      return undefined;
    }
    return Math.round(Number(typed) * 10 ** decimals);
  };
  const count = (column: ImportColumn) => {
    const typed = value(column);
    if (typed === "") return undefined;
    if (!/^\d+$/.test(typed)) {
      errors[column] = "Use a whole number, 0 or more.";
      return undefined;
    }
    return Number(typed);
  };

  const parsed = productFields.safeParse({
    sku: base.sku,
    name: base.name,
    category: value("category"),
    costPrice: amount("cost_price"),
    salePrice: amount("sale_price"),
    reorderPoint: count("reorder_point"),
  });
  for (const issue of parsed.error?.issues ?? []) {
    errors[fieldColumns[issue.path[0] as keyof typeof fieldColumns]] ??= issue.message;
  }

  const openingQuantity = count("opening_quantity") ?? 0;
  if (openingQuantity > maxOpeningQuantity) errors.opening_quantity = "That quantity is too large.";

  const messages = importColumns.flatMap((column) => (errors[column] ? [`${column}: ${errors[column]}`] : []));
  return {
    ...base,
    fields: messages.length === 0 ? parsed.data : undefined,
    // 0 means the same as empty: nothing to record.
    openingQuantity: openingQuantity || null,
    errors: messages,
  };
}

/** Marks every row whose SKU appears more than once, ignoring case like the catalogue does. */
function markRepeatedSkus(rows: FileRow[]) {
  const bySku = new Map<string, FileRow[]>();
  for (const row of rows) {
    if (row.sku === "") continue;
    const key = row.sku.toLowerCase();
    const same = bySku.get(key);
    if (same) same.push(row);
    else bySku.set(key, [row]);
  }
  for (const same of bySku.values()) {
    if (same.length === 1) continue;
    for (const row of same) {
      const others = same.filter((other) => other !== row).map((other) => other.row);
      const where = others.length === 1 ? `row ${others[0]}` : `rows ${others.slice(0, 5).join(", ")}`;
      row.errors.push(`sku: This SKU is also on ${where}.`);
    }
  }
}

function invalidCsv(message: string) {
  return new AppError(400, "invalid_csv", message);
}

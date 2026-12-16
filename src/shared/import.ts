// CSV import types shared by the API and the React app.

/** The columns of an import file, in the template's order. Only `opening_quantity` may be left out. */
export const importColumns = [
  "sku",
  "name",
  "category",
  "cost_price",
  "sale_price",
  "reorder_point",
  "opening_quantity",
] as const;
export type ImportColumn = (typeof importColumns)[number];

/** The largest file Vercel lets through to the API. */
export const maxImportBytes = 4_500_000;
export const fileTooLargeMessage = "The file is larger than 4.5 MB. Split it into smaller files and import them one at a time.";

export type ImportAction = "create" | "update" | "error";

/** What importing one row of the file would do. */
export interface ImportRow {
  /** The row's number as a spreadsheet shows it: the header is row 1. */
  row: number;
  sku: string;
  name: string;
  action: ImportAction;
  /** Why the row can't be imported; empty unless `action` is "error". */
  errors: string[];
  openingQuantity: number | null;
  /** The row updates an Archived Product, which stays archived. */
  archived: boolean;
}

/** What an upload would do, before anything is saved. */
export interface ImportPreview {
  counts: Record<ImportAction, number>;
  /** Every row in file order, or for a long file the first 500 with the errors ahead. */
  rows: ImportRow[];
}

export interface ImportResult {
  created: number;
  updated: number;
  /** How many Opening stock Adjustments were recorded. */
  openingStock: number;
}

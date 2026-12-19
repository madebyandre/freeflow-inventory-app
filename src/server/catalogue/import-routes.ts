import { eq, sql } from "drizzle-orm";
import express, { type ErrorRequestHandler, type Response, Router } from "express";
import {
  fileTooLargeMessage,
  importColumns,
  type ImportPreview,
  type ImportResult,
  type ImportRow,
  maxImportBytes,
} from "../../shared/import.js";
import { actorOf, requireAdmin, requireSignedIn } from "../accounts/session.js";
import type { Auth } from "../auth.js";
import { csvRow } from "../csv.js";
import { type Database, inChunks, type Transaction } from "../db/client.js";
import { isUniqueViolation } from "../db/errors.js";
import { product } from "../db/schema.js";
import type { AppDependencies } from "../dependencies.js";
import { assertDemoRoom } from "../demo/caps.js";
import { AppError } from "../errors.js";
import { currencyDecimals } from "../money.js";
import { recordOpeningStock } from "../stock/ledger.js";
import { type FileRow, readImportFile } from "./import-file.js";

const maxPreviewRows = 500;

/** CSV import of Products, for Admins: everything under /api/imports. */
export function importRouter({ db, clock }: AppDependencies, auth: Auth): Router {
  const router = Router();
  router.use(requireSignedIn(auth, db), requireAdmin);
  // Only signed-in Admins get this far, so no one else can make the server read a large upload.
  router.use(express.raw({ type: "text/csv", limit: maxImportBytes }));

  router.get("/template.csv", (_req, res) => {
    res.attachment("freeflow-products.csv").type("text/csv; charset=utf-8");
    // The byte order mark makes Excel read the file as UTF-8.
    res.send(`﻿${csvRow([...importColumns])}`);
  });

  /** What importing the file would do, saving nothing. */
  router.post("/preview", async (req, res) => {
    const plan = await planImport(db, res, req.body);
    res.json(toPreview(plan.map((planned) => planned.preview)));
  });

  /** Checks the file again and applies all of it, or nothing. */
  router.post("/", async (req, res) => {
    const { business, user } = actorOf(res);
    const result = await db
      .transaction(async (tx) => {
        const plan = await planImport(tx, res, req.body);
        const failed = plan.filter((planned) => planned.preview.action === "error").length;
        if (failed > 0) {
          const rows = failed === 1 ? "1 row has errors" : `${failed} rows have errors`;
          throw new AppError(400, "import_has_errors", `${rows}, so nothing was imported. Preview the file to see why.`);
        }

        const now = clock.now();
        const creates = plan.filter((planned) => !planned.existing);
        const updates = plan.filter((planned) => planned.existing);
        const openings: { productId: string; quantity: number }[] = [];

        await inChunks(creates, async (chunk) => {
          const inserted = await tx
            .insert(product)
            .values(chunk.map(({ file }) => ({ ...file.fields!, businessId: business.id, createdAt: now, updatedAt: now })))
            .returning({ id: product.id, sku: product.sku });
          const ids = new Map(inserted.map((row) => [row.sku, row.id]));
          for (const { file } of chunk) {
            if (file.openingQuantity) openings.push({ productId: ids.get(file.fields!.sku)!, quantity: file.openingQuantity });
          }
        });

        // An upsert on the id updates many Products in one statement. The SKU keeps the spelling it has.
        await inChunks(updates, async (chunk) => {
          await tx
            .insert(product)
            .values(chunk.map(({ file, existing }) => ({ ...existing!, ...file.fields!, sku: existing!.sku, updatedAt: now })))
            .onConflictDoUpdate({
              target: product.id,
              set: {
                name: sql`excluded.name`,
                category: sql`excluded.category`,
                costPrice: sql`excluded.cost_price`,
                salePrice: sql`excluded.sale_price`,
                reorderPoint: sql`excluded.reorder_point`,
                updatedAt: sql`excluded.updated_at`,
              },
            });
        });

        await recordOpeningStock(tx, { businessId: business.id, userId: user.id, now }, openings);
        return { created: creates.length, updated: updates.length, openingStock: openings.length } satisfies ImportResult;
      })
      .catch(rethrowConflict);
    res.json(result);
  });

  router.use(rethrowTooLarge);
  return router;
}

/**
 * Reads the file and decides what each row would do to the signed-in Business's
 * catalogue. SKUs match ignoring case, and a Category takes the spelling the
 * Business (or an earlier row) already uses, as when creating a Product by hand.
 */
async function planImport(db: Database | Transaction, res: Response, body: unknown) {
  const { business } = actorOf(res);
  const rows = readImportFile(body, currencyDecimals(business.currency));
  const products = await db.select().from(product).where(eq(product.businessId, business.id));
  const bySku = new Map(products.map((row) => [row.sku.toLowerCase(), row]));
  const categories = new Map(products.map((row) => [row.category.toLowerCase(), row.category]));

  const planned = rows.map((file: FileRow) => {
    const existing = bySku.get(file.sku.toLowerCase());
    const errors = [...file.errors];
    if (existing && file.openingQuantity) {
      errors.push("opening_quantity: This Product already exists. Leave this empty, and record an Adjustment to change its stock.");
    }
    if (file.fields) {
      const key = file.fields.category.toLowerCase();
      if (!categories.has(key)) categories.set(key, file.fields.category);
      file.fields.category = categories.get(key)!;
    }
    const preview: ImportRow = {
      row: file.row,
      sku: file.sku,
      name: file.name,
      action: errors.length > 0 ? "error" : existing ? "update" : "create",
      errors,
      openingQuantity: file.openingQuantity,
      archived: Boolean(existing?.archivedAt),
    };
    return { file, existing, preview };
  });
  // Refused already at the preview, so nobody fixes a file only to have the import turned down.
  await assertDemoRoom(db, business, "products", planned.filter((row) => row.preview.action === "create").length);
  return planned;
}

function toPreview(rows: ImportRow[]): ImportPreview {
  const counts = { create: 0, update: 0, error: 0 };
  for (const row of rows) counts[row.action]++;
  // A long file would outgrow Vercel's response limit, and the errors are what need reading.
  const shown =
    rows.length <= maxPreviewRows
      ? rows
      : [...rows.filter((row) => row.action === "error"), ...rows.filter((row) => row.action !== "error")].slice(0, maxPreviewRows);
  return { counts, rows: shown };
}

function rethrowConflict(error: unknown): never {
  if (isUniqueViolation(error)) {
    throw new AppError(409, "import_conflict", "Your Products changed while importing. Preview the file again.");
  }
  throw error;
}

const rethrowTooLarge: ErrorRequestHandler = (error, _req, _res, next) => {
  const tooLarge = (error as { type?: unknown })?.type === "entity.too.large";
  next(tooLarge ? new AppError(413, "file_too_large", fileTooLargeMessage) : error);
};

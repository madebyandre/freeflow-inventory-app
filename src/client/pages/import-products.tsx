import { type ChangeEvent, useState } from "react";
import { Link, useRouteLoaderData } from "react-router";
import {
  fileTooLargeMessage,
  type ImportAction,
  type ImportPreview,
  type ImportResult,
  type ImportRow,
  maxImportBytes,
} from "../../shared/import";
import { ApiError, api, type Me } from "@/api";
import { FormError } from "@/components/form-error";
import { FormField } from "@/components/form-field";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { useFormSubmit } from "@/hooks/use-form-submit";
import { toMoneyInput } from "@/lib/money";
import { cn } from "@/lib/utils";

const actionLabels: Record<ImportAction, string> = { create: "New", update: "Update", error: "Error" };

/** Admin-only: upload a CSV of Products, check what it would do, then import all of it. */
export function ImportProductsPage() {
  const me = useRouteLoaderData("signed-in") as Me;
  const [checked, setChecked] = useState<{ file: File; preview: ImportPreview }>();
  const [result, setResult] = useState<ImportResult>();

  const upload = useFormSubmit(async (form) => {
    setChecked(undefined);
    setResult(undefined);
    const file = form.get("file");
    if (!(file instanceof File) || file.name === "") {
      throw new ApiError(400, "invalid_csv", "Choose a CSV file first.");
    }
    // Vercel refuses a larger upload before the API can explain why.
    if (file.size > maxImportBytes) throw new ApiError(413, "file_too_large", fileTooLargeMessage);
    setChecked({ file, preview: await api<ImportPreview>("/imports/preview", { method: "POST", body: file }) });
  });

  const save = useFormSubmit(async () => {
    setResult(await api<ImportResult>("/imports", { method: "POST", body: checked!.file }));
    setChecked(undefined);
  });

  function forgetPreview(_event: ChangeEvent<HTMLInputElement>) {
    setChecked(undefined);
    setResult(undefined);
  }

  const counts = checked?.preview.counts;
  const importable = counts && counts.error === 0 ? counts.create + counts.update : 0;

  return (
    <section aria-labelledby="import-heading" className="grid gap-6">
      <Link to="/products" className="text-sm text-muted-foreground underline-offset-4 hover:underline">
        ← Products
      </Link>
      <div className="grid gap-1">
        <h1 id="import-heading" className="text-2xl font-semibold">
          Import Products
        </h1>
        <p className="max-w-prose text-muted-foreground">
          Add or update many Products from one CSV file. A new SKU creates a Product, and a SKU you already have
          updates it. You'll see what would happen before anything is saved.
        </p>
        <p className="max-w-prose text-sm text-muted-foreground">
          Write prices as plain numbers such as {toMoneyInput(450, me.business.currency)}, and fill in opening_quantity only for new Products.{" "}
          <a href="/api/imports/template.csv" download className="font-medium text-foreground underline underline-offset-4">
            Download the template
          </a>
        </p>
      </div>

      <div role="status" className="empty:hidden">
        {result && (
          <Alert>
            <AlertDescription>
              <span>
                Imported: {result.created} new, {result.updated} updated, {result.openingStock} with opening stock.{" "}
                <Link to="/products" className="font-medium underline underline-offset-4">
                  See your Products
                </Link>
              </span>
            </AlertDescription>
          </Alert>
        )}
      </div>

      <form className="grid max-w-xl justify-items-start gap-4" onSubmit={upload.onSubmit} noValidate>
        <FormError message={upload.formError} ref={upload.errorRef} />
        <FormField name="file" label="CSV file" type="file" accept=".csv,text/csv" onChange={forgetPreview} />
        <Button type="submit" variant={checked ? "outline" : "default"} disabled={upload.submitting}>
          {upload.submitting ? "Checking…" : "Preview"}
        </Button>
      </form>

      {checked && counts && (
        <section aria-labelledby="preview-heading" className="grid gap-4">
          <div className="grid gap-1">
            <h2 id="preview-heading" className="text-lg font-semibold">
              Preview
            </h2>
            <p role="status" className="text-muted-foreground">
              {counts.create} new, {counts.update} updated, {counts.error} with errors. Nothing has been saved yet.
              {counts.error > 0 && " Fix the file and preview it again to import."}
            </p>
          </div>
          <form className="grid justify-items-start gap-4" onSubmit={save.onSubmit}>
            <FormError message={save.formError} ref={save.errorRef} />
            {importable > 0 && (
              <Button type="submit" disabled={save.submitting}>
                {save.submitting ? "Importing…" : `Import ${importable} ${importable === 1 ? "Product" : "Products"}`}
              </Button>
            )}
          </form>
          <PreviewRows preview={checked.preview} />
        </section>
      )}
    </section>
  );
}

function PreviewRows({ preview }: { preview: ImportPreview }) {
  const total = preview.counts.create + preview.counts.update + preview.counts.error;
  return (
    <div className="grid gap-2">
      {preview.rows.length < total && (
        <p className="text-sm text-muted-foreground">
          Showing {preview.rows.length} of {total} rows, errors first.
        </p>
      )}
      <ul aria-label="Rows" className="divide-y rounded-lg border">
        {preview.rows.map((row) => (
          <PreviewRow key={row.row} row={row} />
        ))}
      </ul>
    </div>
  );
}

function PreviewRow({ row }: { row: ImportRow }) {
  return (
    <li className="grid grid-cols-[1fr_auto] items-start gap-x-4 gap-y-1 p-4">
      <span className="min-w-0">
        <span className="block font-medium break-words">{row.name || "(no name)"}</span>
        <span className="block text-sm break-words text-muted-foreground">
          Row {row.row} · {row.sku || "(no SKU)"}
          {row.openingQuantity !== null && ` · Opening stock ${row.openingQuantity}`}
          {row.archived && " · Archived Product, which stays archived"}
        </span>
      </span>
      <span
        className={cn(
          "rounded-md border px-2 py-0.5 text-xs font-medium",
          row.action === "error" && "border-destructive text-destructive",
        )}
      >
        {actionLabels[row.action]}
      </span>
      {row.errors.length > 0 && (
        <ul className="col-span-2 grid gap-0.5 text-sm text-destructive">
          {row.errors.map((error) => (
            <li key={error}>{error}</li>
          ))}
        </ul>
      )}
    </li>
  );
}

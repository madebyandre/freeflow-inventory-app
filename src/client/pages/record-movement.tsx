import { useState } from "react";
import { Link, useLoaderData, useRevalidator, useRouteLoaderData } from "react-router";
import type { Product } from "../../shared/product";
import {
  adjustmentDirectionLabels,
  adjustmentDirections,
  adjustmentReasonLabels,
  adjustmentReasons,
  noteRequiredMessage,
  noteRequiredReason,
  type RecordedMovement,
  type StockMovementType,
  stockMovementLabels as typeLabels,
  stockMovementTypes,
} from "../../shared/stock-movement";
import { ApiError, api, type Me } from "@/api";
import { FormError } from "@/components/form-error";
import { FormField } from "@/components/form-field";
import { SelectField } from "@/components/select-field";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { useFormSubmit } from "@/hooks/use-form-submit";
import { formatMoney, parseMoney, toMoneyInput } from "@/lib/money";

const typeHints: Record<StockMovementType, string> = {
  in: "Bought from a supplier",
  out: "Sold to a customer",
  adjustment: "Count, damage or fix",
};

/** Records an In (stock bought), an Out (stock sold) or an Adjustment for one Product. Every User can. */
export function RecordMovementPage() {
  const product = useLoaderData() as Product;
  const me = useRouteLoaderData("signed-in") as Me;
  const revalidator = useRevalidator();
  const currency = me.business.currency;
  const example = toMoneyInput(899, currency);

  const [type, setType] = useState<StockMovementType>(product.onHandQuantity === 0 ? "in" : "out");
  const [recorded, setRecorded] = useState<{ type: StockMovementType; quantity: number; result: RecordedMovement }>();
  // Changing this remounts the inputs, so each saved Movement starts a blank form.
  const [formKey, setFormKey] = useState(0);

  const priceField = type === "in" ? "unitCost" : "unitSalePrice";
  const priceLabel = type === "in" ? "Unit Cost" : "Unit Sale Price";

  const { onSubmit, submitting, fieldErrors, formError, errorRef } = useFormSubmit(async (form) => {
    const text = (name: string) => String(form.get(name) ?? "").trim();
    const quantityText = text("quantity");
    const quantity = /^\d+$/.test(quantityText) ? Number(quantityText) : undefined;

    const fields: Record<string, string> = {};
    if (quantity === undefined || quantity < 1) fields.quantity = "Enter a whole number of units, such as 5.";

    let details: { direction: string; reason: string } | { unitCost: number | undefined } | { unitSalePrice: number | undefined };
    if (type === "adjustment") {
      if (text("reason") === noteRequiredReason && !text("note")) fields.note = noteRequiredMessage;
      details = { direction: text("direction"), reason: text("reason") };
    } else {
      const price = parseMoney(text(priceField), currency);
      if (price === undefined) fields[priceField] = `Enter an amount, such as ${example}.`;
      details = type === "in" ? { unitCost: price } : { unitSalePrice: price };
    }
    if (Object.keys(fields).length > 0) {
      throw new ApiError(400, "validation_error", "Please fix the fields below.", fields);
    }

    setRecorded(undefined);
    const body = { type, quantity, ...details, note: text("note") };
    const result = await api<RecordedMovement>(`/products/${product.id}/movements`, { method: "POST", body });
    setRecorded({ type, quantity: quantity!, result });
    setFormKey((key) => key + 1);
    await revalidator.revalidate();
  });

  const priceDefault = toMoneyInput(type === "in" ? product.costPrice : product.salePrice, currency);

  return (
    <section aria-labelledby="record-heading" className="grid max-w-xl gap-6">
      <Link to="/record" className="text-sm text-muted-foreground underline-offset-4 hover:underline">
        ← Choose another Product
      </Link>
      <div className="grid gap-1">
        <h1 id="record-heading" className="text-2xl font-semibold break-words">
          Record stock: {product.name}
        </h1>
        <p className="text-muted-foreground">
          {product.sku} · <span className="tabular-nums">{product.onHandQuantity}</span> on hand ·{" "}
          <Link to={`/products/${product.id}`} className="underline underline-offset-4">
            View history
          </Link>
        </p>
      </div>

      <div role="status" className="grid gap-3 empty:hidden">
        {recorded && (
          <Alert>
            <AlertDescription>
              Recorded {typeLabels[recorded.type]}: {recorded.result.movement.quantityChange > 0 ? "added" : "removed"}{" "}
              {recorded.quantity}. Now {recorded.result.onHandQuantity} on hand.
            </AlertDescription>
          </Alert>
        )}
        {recorded?.result.warning && (
          <Alert>
            <AlertDescription>
              <strong>Heads up:</strong> {recorded.result.warning.message}
            </AlertDescription>
          </Alert>
        )}
      </div>

      <form className="grid gap-4" onSubmit={onSubmit} noValidate>
        <FormError message={formError} ref={errorRef} />
        <fieldset className="grid gap-2">
          <legend className="mb-2 text-sm font-medium">Type</legend>
          <div className="grid grid-cols-3 gap-2">
            {stockMovementTypes.map((value) => (
              <div key={value}>
                <input
                  type="radio"
                  id={`type-${value}`}
                  name="type"
                  value={value}
                  checked={type === value}
                  onChange={() => setType(value)}
                  className="peer sr-only"
                />
                <Label
                  htmlFor={`type-${value}`}
                  className="flex min-h-11 cursor-pointer flex-col items-center justify-center rounded-md border px-3 py-2 text-center peer-checked:border-foreground peer-checked:bg-muted peer-focus-visible:ring-[3px] peer-focus-visible:ring-ring/50"
                >
                  <span className="font-semibold">{typeLabels[value]}</span>
                  <span className="text-xs font-normal text-muted-foreground">
                    {typeHints[value]}
                  </span>
                </Label>
              </div>
            ))}
          </div>
        </fieldset>
        <div className="grid gap-4" key={`${formKey}-${type}`}>
          {type === "adjustment" && (
            <div className="grid gap-4 sm:grid-cols-2">
              <SelectField name="direction" label="Direction" defaultValue="add" error={fieldErrors.direction}>
                {adjustmentDirections.map((direction) => (
                  <option key={direction} value={direction}>
                    {adjustmentDirectionLabels[direction]}
                  </option>
                ))}
              </SelectField>
              <SelectField
                name="reason"
                label="Adjustment Reason"
                defaultValue="stock_count"
                error={fieldErrors.reason}
              >
                {adjustmentReasons.map((reason) => (
                  <option key={reason} value={reason}>
                    {adjustmentReasonLabels[reason]}
                  </option>
                ))}
              </SelectField>
            </div>
          )}
          <div className="grid gap-4 sm:grid-cols-2">
            <FormField
              name="quantity"
              label="Quantity"
              inputMode="numeric"
              autoComplete="off"
              required
              hint={type === "out" ? `Up to ${product.onHandQuantity} on hand.` : "Whole units."}
              error={fieldErrors.quantity}
            />
            {type !== "adjustment" && (
              <FormField
                name={priceField}
                label={priceLabel}
                inputMode="decimal"
                autoComplete="off"
                required
                defaultValue={priceDefault}
                hint={
                  type === "in"
                    ? `Paid per unit, in ${currency}. Becomes the Cost Price.`
                    : `Charged per unit, in ${currency}. Sale Price is ${formatMoney(product.salePrice, currency)}.`
                }
                error={fieldErrors[priceField]}
              />
            )}
          </div>
        </div>
        <FormField
          name="note"
          label={type === "adjustment" ? "Note" : "Note (optional)"}
          autoComplete="off"
          maxLength={500}
          hint={type === "adjustment" ? "Required when the Adjustment Reason is Other." : undefined}
          error={fieldErrors.note}
          key={`${formKey}-${type}-note`}
        />
        <div>
          <Button type="submit" disabled={submitting} className="w-full sm:w-auto">
            {submitting ? "Saving…" : `Record ${typeLabels[type]}`}
          </Button>
        </div>
      </form>
    </section>
  );
}

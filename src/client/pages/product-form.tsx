import { Link, useLoaderData, useNavigate, useRouteLoaderData } from "react-router";
import type { Product } from "../../shared/product";
import { ApiError, api, type Me } from "@/api";
import { FormError } from "@/components/form-error";
import { FormField } from "@/components/form-field";
import { Button } from "@/components/ui/button";
import { useFormSubmit } from "@/hooks/use-form-submit";
import { parseMoney, toMoneyInput } from "@/lib/money";

export interface ProductFormData {
  product?: Product;
  categories: string[];
}

/** Creates a Product, or edits one when the loader provides it. Admins only. */
export function ProductFormPage() {
  const { product, categories } = useLoaderData() as ProductFormData;
  const me = useRouteLoaderData("signed-in") as Me;
  const navigate = useNavigate();
  const currency = me.business.currency;
  const example = toMoneyInput(899, currency);

  const { onSubmit, submitting, fieldErrors, formError, errorRef } = useFormSubmit(async (form) => {
    const body = readProduct(form, currency, example);
    const saved = product
      ? await api<Product>(`/products/${product.id}`, { method: "PATCH", body })
      : await api<Product>("/products", { method: "POST", body });
    navigate(`/products/${saved.id}`);
  });

  const title = product ? `Edit ${product.name}` : "Add a Product";
  return (
    <section aria-labelledby="product-form-heading" className="grid max-w-xl gap-6">
      <Link
        to={product ? `/products/${product.id}` : "/products"}
        className="text-sm text-muted-foreground underline-offset-4 hover:underline"
      >
        ← {product ? product.name : "All Products"}
      </Link>
      <h1 id="product-form-heading" className="text-2xl font-semibold break-words">
        {title}
      </h1>
      <form className="grid gap-4" onSubmit={onSubmit} noValidate>
        <FormError message={formError} ref={errorRef} />
        <div className="grid gap-4 sm:grid-cols-2">
          <FormField
            name="sku"
            label="SKU"
            required
            autoCapitalize="characters"
            defaultValue={product?.sku}
            hint="Your code for it. Unique in your Business."
            error={fieldErrors.sku}
          />
          <FormField
            name="category"
            label="Category"
            required
            list="category-suggestions"
            autoComplete="off"
            defaultValue={product?.category}
            error={fieldErrors.category}
          />
        </div>
        <datalist id="category-suggestions">
          {categories.map((name) => (
            <option key={name} value={name} />
          ))}
        </datalist>
        <FormField name="name" label="Name" required defaultValue={product?.name} error={fieldErrors.name} />
        <div className="grid gap-4 sm:grid-cols-3">
          <FormField
            name="costPrice"
            label="Cost Price"
            inputMode="decimal"
            required
            defaultValue={product && toMoneyInput(product.costPrice, currency)}
            hint={`What you pay per unit, in ${currency}.`}
            error={fieldErrors.costPrice}
          />
          <FormField
            name="salePrice"
            label="Sale Price"
            inputMode="decimal"
            required
            defaultValue={product && toMoneyInput(product.salePrice, currency)}
            hint={`What you charge, in ${currency}.`}
            error={fieldErrors.salePrice}
          />
          <FormField
            name="reorderPoint"
            label="Reorder Point"
            inputMode="numeric"
            required
            defaultValue={product?.reorderPoint}
            hint="Low Stock at or below this."
            error={fieldErrors.reorderPoint}
          />
        </div>
        <div>
          <Button type="submit" disabled={submitting}>
            {submitting ? "Saving…" : "Save Product"}
          </Button>
        </div>
      </form>
    </section>
  );
}

/**
 * Turns the form into the API's shape. Amounts that can't be read are reported
 * as field errors right away, the same way the server reports its own.
 */
function readProduct(form: FormData, currency: string, example: string) {
  const text = (name: string) => String(form.get(name) ?? "");
  const costPrice = parseMoney(text("costPrice"), currency);
  const salePrice = parseMoney(text("salePrice"), currency);
  const reorderText = text("reorderPoint").trim();
  const reorderPoint = /^\d+$/.test(reorderText) ? Number(reorderText) : undefined;

  const fields: Record<string, string> = {};
  if (costPrice === undefined) fields.costPrice = `Enter an amount, such as ${example}.`;
  if (salePrice === undefined) fields.salePrice = `Enter an amount, such as ${example}.`;
  if (reorderPoint === undefined) fields.reorderPoint = "Enter a whole number, such as 10.";
  if (Object.keys(fields).length > 0) {
    throw new ApiError(400, "validation_error", "Please fix the fields below.", fields);
  }
  return { sku: text("sku"), name: text("name"), category: text("category"), costPrice, salePrice, reorderPoint };
}

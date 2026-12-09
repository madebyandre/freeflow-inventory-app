import { Link, useLoaderData, useRouteLoaderData } from "react-router";
import type { Product } from "../../shared/product";
import type { Me } from "@/api";
import { Button } from "@/components/ui/button";
import { formatMoney } from "@/lib/money";

/** One Product's current figures. Its Stock Movements will be listed here too. */
export function ProductDetailPage() {
  const product = useLoaderData() as Product;
  const me = useRouteLoaderData("signed-in") as Me;
  const money = (minor: number) => formatMoney(minor, me.business.currency);

  const figures = [
    { label: "SKU", value: product.sku },
    { label: "Category", value: product.category },
    { label: "On-hand Quantity", value: product.onHandQuantity },
    { label: "Reorder Point", value: product.reorderPoint },
    { label: "Cost Price", value: money(product.costPrice) },
    { label: "Sale Price", value: money(product.salePrice) },
  ];

  return (
    <section aria-labelledby="product-heading" className="grid gap-6">
      <Link to="/products" className="text-sm text-muted-foreground underline-offset-4 hover:underline">
        ← All Products
      </Link>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <h1 id="product-heading" className="text-2xl font-semibold break-words">
          {product.name}
        </h1>
        {me.user.role === "admin" && (
          <Button asChild variant="outline">
            <Link to={`/products/${product.id}/edit`}>Edit</Link>
          </Button>
        )}
      </div>
      <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-lg border bg-border sm:grid-cols-3">
        {figures.map(({ label, value }) => (
          <div key={label} className="grid gap-1 bg-background p-4">
            <dt className="text-sm text-muted-foreground">{label}</dt>
            <dd className="font-medium tabular-nums break-words">{value}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

import { Link, useLoaderData, useNavigate, useRevalidator, useRouteLoaderData } from "react-router";
import type { Product } from "../../shared/product";
import { adjustmentReasonLabels, type StockMovement, stockMovementLabels } from "../../shared/stock-movement";
import { api, type Me } from "@/api";
import { FormError } from "@/components/form-error";
import { Button } from "@/components/ui/button";
import { useFormSubmit } from "@/hooks/use-form-submit";
import { formatMoney } from "@/lib/money";

export interface ProductDetailData {
  product: Product;
  movements: StockMovement[];
}

/** One Product's current figures and its Stock Movements, newest first. */
export function ProductDetailPage() {
  const { product, movements } = useLoaderData() as ProductDetailData;
  const me = useRouteLoaderData("signed-in") as Me;
  const money = (minor: number) => formatMoney(minor, me.business.currency);
  const isAdmin = me.user.role === "admin";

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
      <Link
        to={product.archived ? "/products/archived" : "/products"}
        className="text-sm text-muted-foreground underline-offset-4 hover:underline"
      >
        {product.archived ? "← Archived Products" : "← All Products"}
      </Link>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <h1 id="product-heading" className="text-2xl font-semibold break-words">
          {product.name}
        </h1>
        <div className="flex gap-2">
          {!product.archived && (
            <Button asChild>
              <Link to={`/products/${product.id}/record`}>Record stock</Link>
            </Button>
          )}
          {isAdmin && (
            <Button asChild variant="outline">
              <Link to={`/products/${product.id}/edit`}>Edit</Link>
            </Button>
          )}
        </div>
      </div>
      {product.archived && (
        <p className="rounded-lg border border-dashed p-4 text-muted-foreground">
          This Product is archived: it's hidden from the Product list and the dashboard, and takes no new stock.
          Its history stays here.
        </p>
      )}
      {isAdmin && <ArchiveControl product={product} />}
      <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-lg border bg-border sm:grid-cols-3">
        {figures.map(({ label, value }) => (
          <div key={label} className="grid gap-1 bg-background p-4">
            <dt className="text-sm text-muted-foreground">{label}</dt>
            <dd className="font-medium tabular-nums break-words">{value}</dd>
          </div>
        ))}
      </dl>
      <MovementHistory movements={movements} money={money} />
    </section>
  );
}

/** Admins archive a Product that's no longer stocked, or put an Archived one back in use. */
function ArchiveControl({ product }: { product: Product }) {
  const navigate = useNavigate();
  const revalidator = useRevalidator();
  const { onSubmit, submitting, formError, errorRef } = useFormSubmit(async () => {
    if (product.archived) {
      await api(`/products/${product.id}/unarchive`, { method: "POST" });
      await revalidator.revalidate();
    } else {
      await api(`/products/${product.id}/archive`, { method: "POST" });
      await navigate("/products/archived");
    }
  });

  return (
    <form onSubmit={onSubmit} className="grid justify-items-start gap-3">
      <FormError message={formError} ref={errorRef} />
      <Button type="submit" variant="outline" disabled={submitting}>
        {product.archived ? "Un-archive Product" : "Archive Product"}
      </Button>
    </form>
  );
}

/** What follows a Movement's quantity: the Unit Cost, the Unit Sale Price or the Adjustment Reason. */
export function describeMovementDetail(movement: StockMovement, money: (minor: number) => string): string {
  if (movement.type === "adjustment") {
    return movement.adjustmentReason ? ` · ${adjustmentReasonLabels[movement.adjustmentReason]}` : "";
  }
  const price = movement.type === "in" ? movement.unitCost : movement.unitSalePrice;
  return price === null ? "" : ` at ${money(price)}`;
}

function MovementHistory({ movements, money }: { movements: StockMovement[]; money: (minor: number) => string }) {
  return (
    <section aria-labelledby="movements-heading" className="grid gap-3">
      <h2 id="movements-heading" className="text-lg font-semibold">
        Stock Movements
      </h2>
      {movements.length === 0 ? (
        <p className="rounded-lg border border-dashed p-6 text-muted-foreground">No Stock Movements yet.</p>
      ) : (
        <ul aria-label="Stock Movements" className="divide-y rounded-lg border">
          {movements.map((movement) => (
            <li key={movement.id} className="grid grid-cols-[1fr_auto] gap-x-4 gap-y-1 p-4">
              <span className="font-medium">
                {stockMovementLabels[movement.type]}{" "}
                <span className="tabular-nums">
                  {movement.quantityChange > 0 ? "+" : "−"}
                  {Math.abs(movement.quantityChange)}
                </span>
                <span className="font-normal text-muted-foreground tabular-nums">{describeMovementDetail(movement, money)}</span>
              </span>
              <time dateTime={movement.createdAt} className="text-right text-sm text-muted-foreground">
                {new Date(movement.createdAt).toLocaleString("en", { dateStyle: "medium", timeStyle: "short" })}
              </time>
              <span className="min-w-0 text-sm text-muted-foreground break-words">
                {movement.userName}
                {movement.note && ` · ${movement.note}`}
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

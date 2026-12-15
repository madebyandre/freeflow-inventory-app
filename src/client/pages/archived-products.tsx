import { Link, useLoaderData, useRouteLoaderData } from "react-router";
import type { Product } from "../../shared/product";
import type { Me } from "@/api";
import { ProductList } from "@/pages/products";

/** The Products an Admin has archived. Open one to un-archive it. */
export function ArchivedProductsPage() {
  const products = useLoaderData() as Product[];
  const me = useRouteLoaderData("signed-in") as Me;

  return (
    <section aria-labelledby="archived-heading" className="grid gap-6">
      <Link to="/products" className="text-sm text-muted-foreground underline-offset-4 hover:underline">
        ← All Products
      </Link>
      <div className="grid gap-1">
        <h1 id="archived-heading" className="text-2xl font-semibold">
          Archived Products
        </h1>
        <p className="text-muted-foreground">
          Products you no longer stock. Their history stays in your reports. Open one to un-archive it.
        </p>
      </div>
      {products.length === 0 ? (
        <p className="rounded-lg border border-dashed p-6 text-muted-foreground">No Archived Products.</p>
      ) : (
        <ProductList products={products} currency={me.business.currency} />
      )}
    </section>
  );
}

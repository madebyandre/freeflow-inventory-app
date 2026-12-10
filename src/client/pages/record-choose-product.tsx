import { Form, Link, useLoaderData, useSearchParams } from "react-router";
import type { Product } from "../../shared/product";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

/** The first step of recording stock: find the Product by SKU or name. */
export function RecordChooseProductPage() {
  const products = useLoaderData() as Product[];
  const [params] = useSearchParams();
  const search = params.get("search") ?? "";

  return (
    <section aria-labelledby="record-choose-heading" className="grid max-w-xl gap-6">
      <div className="grid gap-1">
        <h1 id="record-choose-heading" className="text-2xl font-semibold">
          Record stock
        </h1>
        <p className="text-muted-foreground">Find the Product, then record an In or an Out.</p>
      </div>
      <Form role="search" method="get" className="grid grid-cols-[1fr_auto] items-end gap-3">
        <div className="grid gap-2">
          <Label htmlFor="search">Find a Product</Label>
          <Input id="search" name="search" type="search" placeholder="SKU or name" defaultValue={search} autoFocus />
        </div>
        <Button type="submit">Search</Button>
      </Form>
      {products.length === 0 ? (
        <p className="rounded-lg border p-6 text-muted-foreground">
          {search ? "No Products match." : "There are no Products yet."}
        </p>
      ) : (
        <ul aria-label="Products" className="divide-y rounded-lg border">
          {products.map((product) => (
            <li key={product.id}>
              <Link
                to={`/products/${product.id}/record`}
                className="flex min-h-14 items-center justify-between gap-4 p-4 outline-none hover:bg-muted/50 focus-visible:bg-muted/50 focus-visible:ring-[3px] focus-visible:ring-ring/50"
              >
                <span className="min-w-0">
                  <span className="block truncate font-medium">{product.name}</span>
                  <span className="block truncate text-sm text-muted-foreground">{product.sku}</span>
                </span>
                <span className="shrink-0 tabular-nums">{product.onHandQuantity} on hand</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

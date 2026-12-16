import { Form, Link, useLoaderData, useRouteLoaderData, useSearchParams } from "react-router";
import type { Product } from "../../shared/product";
import type { Me } from "@/api";
import { NativeSelect } from "@/components/native-select";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { formatMoney } from "@/lib/money";

export interface ProductsData {
  products: Product[];
  categories: string[];
}

/** The catalogue: every User can search it; Admins can add to it. */
export function ProductsPage() {
  const { products, categories } = useLoaderData() as ProductsData;
  const me = useRouteLoaderData("signed-in") as Me;
  const [params] = useSearchParams();
  const search = params.get("search") ?? "";
  const category = params.get("category") ?? "";
  const isAdmin = me.user.role === "admin";
  const empty = search === "" && category === "" && products.length === 0;

  return (
    <section aria-labelledby="products-heading" className="grid gap-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="grid gap-1">
          <h1 id="products-heading" className="text-2xl font-semibold">
            Products
          </h1>
          <p className="text-muted-foreground">Everything your Business stocks, with what's on hand now.</p>
        </div>
        {isAdmin && !empty && (
          <div className="flex flex-wrap gap-2">
            <Button asChild variant="outline">
              <Link to="/products/archived">Archived Products</Link>
            </Button>
            <Button asChild variant="outline">
              <Link to="/products/import">Import CSV</Link>
            </Button>
            <Button asChild>
              <Link to="/products/new">Add Product</Link>
            </Button>
          </div>
        )}
      </div>

      {empty ? (
        <EmptyCatalogue isAdmin={isAdmin} />
      ) : (
        <>
          <Form role="search" method="get" className="grid gap-3 sm:grid-cols-[1fr_12rem_auto] sm:items-end">
            <div className="grid gap-2">
              <Label htmlFor="search">Search</Label>
              <Input id="search" name="search" type="search" placeholder="SKU or name" defaultValue={search} />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="category">Category</Label>
              <NativeSelect id="category" name="category" defaultValue={category}>
                <option value="">All Categories</option>
                {categories.map((name) => (
                  <option key={name} value={name}>
                    {name}
                  </option>
                ))}
              </NativeSelect>
            </div>
            <Button type="submit" variant="outline">
              Search
            </Button>
          </Form>

          {products.length === 0 ? (
            <div className="grid justify-items-start gap-2 rounded-lg border p-6">
              <p className="font-medium">No Products match</p>
              <p className="text-sm text-muted-foreground">Try another SKU, name or Category.</p>
              <Link to="/products" className="text-sm font-medium underline underline-offset-4">
                Show all Products
              </Link>
            </div>
          ) : (
            <ProductList products={products} currency={me.business.currency} />
          )}
        </>
      )}
    </section>
  );
}

export function ProductList({ products, currency }: { products: Product[]; currency: string }) {
  return (
    <ul aria-label="Products" className="divide-y rounded-lg border">
      {products.map((product) => (
        <li key={product.id}>
          <Link
            to={`/products/${product.id}`}
            className="grid grid-cols-[1fr_auto] gap-x-4 gap-y-1 p-4 outline-none hover:bg-muted/50 focus-visible:bg-muted/50 focus-visible:ring-[3px] focus-visible:ring-ring/50"
          >
            <span className="min-w-0">
              <span className="block truncate font-medium">{product.name}</span>
              <span className="block truncate text-sm text-muted-foreground">
                {product.sku} · {product.category}
              </span>
            </span>
            <span className="text-right">
              <span className="block font-medium tabular-nums">{product.onHandQuantity} on hand</span>
              <span className="block text-sm text-muted-foreground tabular-nums">
                {formatMoney(product.salePrice, currency)}
              </span>
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

function EmptyCatalogue({ isAdmin }: { isAdmin: boolean }) {
  return (
    <div className="grid justify-items-start gap-3 rounded-lg border border-dashed p-8">
      <p className="text-lg font-medium">No Products yet</p>
      {isAdmin ? (
        <>
          <p className="max-w-prose text-muted-foreground">
            Add the things you stock, with what you pay and what you charge. Freeflow then tracks what's on hand
            and how much cash is sitting on your shelves.
          </p>
          <Button asChild>
            <Link to="/products/new">Add a Product</Link>
          </Button>
          <p className="text-sm text-muted-foreground">
            Have them in a spreadsheet?{" "}
            <Link to="/products/import" className="font-medium text-foreground underline underline-offset-4">
              Import them from a CSV
            </Link>
          </p>
        </>
      ) : (
        <p className="max-w-prose text-muted-foreground">An Admin of your Business adds Products. Check back soon.</p>
      )}
    </div>
  );
}

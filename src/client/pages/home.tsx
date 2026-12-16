import { Link, useLoaderData, useRouteLoaderData } from "react-router";
import type { Dashboard, DeadStockItem, LowStockItem, MarginReport } from "../../shared/dashboard";
import type { Me } from "@/api";
import { Button } from "@/components/ui/button";
import { formatDays } from "@/lib/days";
import type { MarginPeriod } from "@/lib/margin-period";
import { formatMoney } from "@/lib/money";
import { Margin } from "@/pages/home-margin";

export interface HomeData {
  dashboard: Dashboard;
  margin: MarginReport;
  period: MarginPeriod;
}

/** The landing screen: the cash tied up in stock, what needs reordering, what isn't selling, then what earns money. */
export function HomePage() {
  const { dashboard, margin, period } = useLoaderData() as HomeData;
  const me = useRouteLoaderData("signed-in") as Me;
  const isAdmin = me.user.role === "admin";

  return (
    <section aria-labelledby="dashboard-heading" className="grid gap-6">
      <h1 id="dashboard-heading" className="text-2xl font-semibold">
        Dashboard
      </h1>
      {dashboard.productCount === 0 ? (
        <NoProducts isAdmin={isAdmin} />
      ) : (
        <>
          <StockValue dashboard={dashboard} currency={me.business.currency} />
          <LowStock items={dashboard.lowStock} />
          <DeadStock
            items={dashboard.deadStock}
            windowDays={dashboard.deadStockWindowDays}
            currency={me.business.currency}
            isAdmin={isAdmin}
          />
          <Margin report={margin} period={period} currency={me.business.currency} />
        </>
      )}
    </section>
  );
}

function StockValue({ dashboard, currency }: { dashboard: Dashboard; currency: string }) {
  const products = dashboard.productCount === 1 ? "1 Product" : `${dashboard.productCount} Products`;
  return (
    <section aria-labelledby="stock-value-heading" className="grid gap-1 rounded-lg border p-6">
      <h2 id="stock-value-heading" className="text-sm font-medium text-muted-foreground">
        Stock Value
      </h2>
      <p className="text-4xl font-semibold tracking-tight tabular-nums break-words">
        {formatMoney(dashboard.stockValue, currency)}
      </p>
      <p className="text-sm text-muted-foreground">
        Cash tied up in {products}, at what you last paid for each.
      </p>
    </section>
  );
}

function LowStock({ items }: { items: LowStockItem[] }) {
  return (
    <section aria-labelledby="low-stock-heading" className="grid gap-3">
      <div className="grid gap-1">
        <h2 id="low-stock-heading" className="text-lg font-semibold">
          Low Stock
        </h2>
        <p className="text-sm text-muted-foreground">
          Products at or below their Reorder Point: Out of Stock first, then furthest below.
        </p>
      </div>
      {items.length === 0 ? (
        <p className="rounded-lg border border-dashed p-6 text-muted-foreground">
          Nothing is at or below its Reorder Point. You're stocked up.
        </p>
      ) : (
        <ul aria-label="Low Stock" className="divide-y rounded-lg border">
          {items.map((item) => (
            <li key={item.id}>
              <Link
                to={`/products/${item.id}`}
                className="grid grid-cols-[1fr_auto] items-center gap-x-4 gap-y-1 p-4 outline-none hover:bg-muted/50 focus-visible:bg-muted/50 focus-visible:ring-[3px] focus-visible:ring-ring/50"
              >
                <span className="min-w-0">
                  <span className="block truncate font-medium">{item.name}</span>
                  <span className="block text-sm text-muted-foreground tabular-nums">
                    {item.sku} · {item.onHandQuantity} on hand · Reorder Point {item.reorderPoint}
                  </span>
                </span>
                <LowStockStatus item={item} />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

/** Out of Stock stands out first; otherwise how far below the Reorder Point the Product is. */
function LowStockStatus({ item }: { item: LowStockItem }) {
  const shortfall = item.shortfall === 0 ? "At Reorder Point" : `${item.shortfall} short`;
  if (item.onHandQuantity > 0) return <span className="text-right font-medium tabular-nums">{shortfall}</span>;
  return (
    <span className="text-right">
      <span className="block font-medium text-destructive">Out of Stock</span>
      {item.shortfall > 0 && <span className="block text-sm text-muted-foreground tabular-nums">{shortfall}</span>}
    </span>
  );
}

function DeadStock({
  items,
  windowDays,
  currency,
  isAdmin,
}: {
  items: DeadStockItem[];
  windowDays: number;
  currency: string;
  isAdmin: boolean;
}) {
  return (
    <section aria-labelledby="dead-stock-heading" className="grid gap-3">
      <div className="grid gap-1">
        <h2 id="dead-stock-heading" className="text-lg font-semibold">
          Dead Stock
        </h2>
        <p className="text-sm text-muted-foreground">
          Products with stock on hand and no Out in the last {formatDays(windowDays)}: most cash tied up first.
          {isAdmin && (
            <>
              {" "}
              <Link to="/settings" className="underline underline-offset-4 hover:text-foreground">
                Change the window
              </Link>
            </>
          )}
        </p>
      </div>
      {items.length === 0 ? (
        <p className="rounded-lg border border-dashed p-6 text-muted-foreground">
          Nothing on hand has gone more than {formatDays(windowDays)} without an Out. No cash is stuck on the shelf.
        </p>
      ) : (
        <ul aria-label="Dead Stock" className="divide-y rounded-lg border">
          {items.map((item) => (
            <li key={item.id}>
              <Link
                to={`/products/${item.id}`}
                className="grid grid-cols-[1fr_auto] items-center gap-x-4 gap-y-1 p-4 outline-none hover:bg-muted/50 focus-visible:bg-muted/50 focus-visible:ring-[3px] focus-visible:ring-ring/50"
              >
                <span className="min-w-0">
                  <span className="block truncate font-medium">{item.name}</span>
                  <span className="block text-sm text-muted-foreground tabular-nums">
                    {item.sku} · {item.onHandQuantity} on hand
                  </span>
                  <span className="block text-sm text-muted-foreground tabular-nums">
                    {item.daysSinceLastOut === null
                      ? `Never sold · stocked ${formatDays(item.daysSinceFirstMovement)} ago`
                      : `${formatDays(item.daysSinceLastOut)} since last Out`}
                  </span>
                </span>
                <span className="text-right font-medium tabular-nums">{formatMoney(item.cashTiedUp, currency)}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function NoProducts({ isAdmin }: { isAdmin: boolean }) {
  return (
    <div className="grid justify-items-start gap-3 rounded-lg border border-dashed p-8">
      <p className="text-lg font-medium">Nothing to show yet</p>
      {isAdmin ? (
        <>
          <p className="max-w-prose text-muted-foreground">
            Once you add Products and record what comes in, this is where you'll see how much cash is sitting on
            your shelves, what's about to run out, what isn't selling and what earns you money.
          </p>
          <Button asChild>
            <Link to="/products/new">Add a Product</Link>
          </Button>
          <p className="text-sm text-muted-foreground">
            Have them in a spreadsheet?{" "}
            <Link to="/products/import" className="font-medium text-foreground underline underline-offset-4">
              Or import them from a CSV
            </Link>
          </p>
        </>
      ) : (
        <p className="max-w-prose text-muted-foreground">
          An Admin of your Business adds Products. Once they do, you'll see Stock Value, Low Stock, Dead Stock and
          Margin here.
        </p>
      )}
    </div>
  );
}

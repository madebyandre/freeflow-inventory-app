import { type FormEvent, useEffect, useState } from "react";
import { Form, Link, useLoaderData, useNavigation, useRouteLoaderData, useSearchParams } from "react-router";
import {
  adjustmentReasonLabels,
  adjustmentReasons,
  type HistoryMovement,
  type MovementFilterOptions,
  type MovementPage,
  stockMovementLabels,
  stockMovementTypes,
} from "../../shared/stock-movement";
import { ApiError, api, type Me } from "@/api";
import { NativeSelect } from "@/components/native-select";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { historyFilterNames } from "@/lib/history-filters";
import { formatMoney } from "@/lib/money";
import { describeMovementDetail } from "@/pages/product-detail";

export interface HistoryData {
  firstPage: MovementPage;
  options: MovementFilterOptions;
  /** The filters as an API query string. */
  query: string;
}

/** Every Movement of the Business, newest first, with filters and a CSV export of what they show. Every User can use it. */
export function HistoryPage() {
  const { firstPage, options, query } = useLoaderData() as HistoryData;
  const me = useRouteLoaderData("signed-in") as Me;
  const [params] = useSearchParams();
  const navigation = useNavigation();
  const loading = navigation.state === "loading" && navigation.location.pathname === "/history";
  const money = (minor: number) => formatMoney(minor, me.business.currency);
  const filtered = query !== "";

  // Further pages are loaded on request and dropped whenever the filters change.
  const [more, setMore] = useState<{ movements: HistoryMovement[]; nextCursor: string | null }>();
  const [loadingMore, setLoadingMore] = useState(false);
  const [moreError, setMoreError] = useState<string>();
  useEffect(() => {
    setMore(undefined);
    setMoreError(undefined);
  }, [firstPage]);

  const movements = [...firstPage.movements, ...(more?.movements ?? [])];
  const nextCursor = more ? more.nextCursor : firstPage.nextCursor;

  async function loadMore() {
    setLoadingMore(true);
    setMoreError(undefined);
    try {
      const page = await api<MovementPage>(`/movements?${query}${query ? "&" : ""}cursor=${nextCursor}`);
      setMore({ movements: [...(more?.movements ?? []), ...page.movements], nextCursor: page.nextCursor });
    } catch (error) {
      setMoreError(error instanceof ApiError ? error.message : "Something went wrong. Please try again.");
    } finally {
      setLoadingMore(false);
    }
  }

  return (
    <section aria-labelledby="history-heading" className="grid gap-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="grid gap-1">
          <h1 id="history-heading" className="text-2xl font-semibold">
            Movement history
          </h1>
          <p className="text-muted-foreground">Every In, Out and Adjustment, newest first.</p>
        </div>
        <Button asChild variant="outline">
          <a href={`/api/movements/export.csv${query ? `?${query}` : ""}`} download="stock-movements.csv">
            Export to CSV
          </a>
        </Button>
      </div>

      <Filters options={options} params={params} filtered={filtered} />

      <div aria-busy={loading} className={loading ? "opacity-60 transition-opacity" : "transition-opacity"}>
        {movements.length === 0 ? (
          <div className="grid justify-items-start gap-2 rounded-lg border border-dashed p-6">
            <p className="font-medium">{filtered ? "No Movements match" : "No Stock Movements yet"}</p>
            <p className="text-sm text-muted-foreground">
              {filtered ? "Try other filters." : "Record an In, an Out or an Adjustment and it shows up here."}
            </p>
            {filtered && (
              <Link to="/history" className="text-sm font-medium underline underline-offset-4">
                Clear filters
              </Link>
            )}
          </div>
        ) : (
          <ul aria-label="Stock Movements" className="divide-y rounded-lg border">
            {movements.map((movement) => (
              <MovementRow key={movement.id} movement={movement} money={money} />
            ))}
          </ul>
        )}
      </div>

      {moreError && (
        <p role="alert" className="text-sm text-destructive">
          {moreError}
        </p>
      )}
      {nextCursor && (
        <Button type="button" variant="outline" onClick={loadMore} disabled={loadingMore} className="justify-self-center">
          {loadingMore ? "Loading…" : "Load more"}
        </Button>
      )}
    </section>
  );
}

function MovementRow({ movement, money }: { movement: HistoryMovement; money: (minor: number) => string }) {
  return (
    <li className="grid grid-cols-[1fr_auto] gap-x-4 gap-y-1 p-4">
      <Link
        to={`/products/${movement.productId}`}
        className="min-w-0 truncate font-medium underline-offset-4 hover:underline"
      >
        {movement.productName}
        <span className="font-normal text-muted-foreground"> · {movement.productSku}</span>
      </Link>
      <time dateTime={movement.createdAt} className="text-right text-sm text-muted-foreground">
        {new Date(movement.createdAt).toLocaleString("en", { dateStyle: "medium", timeStyle: "short" })}
      </time>
      <span className="min-w-0">
        {stockMovementLabels[movement.type]}{" "}
        <span className="font-medium tabular-nums">
          {movement.quantityChange > 0 ? "+" : "−"}
          {Math.abs(movement.quantityChange)}
        </span>
        <span className="text-muted-foreground tabular-nums">{describeMovementDetail(movement, money)}</span>
      </span>
      <span className="col-span-2 min-w-0 text-sm text-muted-foreground break-words">
        {movement.userName}
        {movement.note && ` · ${movement.note}`}
      </span>
    </li>
  );
}

function Filters({
  options,
  params,
  filtered,
}: {
  options: MovementFilterOptions;
  params: URLSearchParams;
  filtered: boolean;
}) {
  const value = (name: (typeof historyFilterNames)[number]) => params.get(name) ?? "";
  // Remounting on change shows the address's filters in the fields after Clear or back.
  const key = historyFilterNames.map(value).join("|");
  const [rangeError, setRangeError] = useState<string>();

  function check(event: FormEvent<HTMLFormElement>) {
    const data = new FormData(event.currentTarget);
    const from = String(data.get("from"));
    const to = String(data.get("to"));
    if (from && to && from > to) {
      event.preventDefault();
      setRangeError("The end date can't be before the start date.");
    }
  }

  return (
    <Form
      key={key}
      role="search"
      aria-label="Filter the history"
      method="get"
      onSubmit={check}
      className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3"
    >
      <div className="grid gap-2">
        <Label htmlFor="from">From</Label>
        <Input id="from" name="from" type="date" defaultValue={value("from")} />
      </div>
      <div className="grid gap-2">
        <Label htmlFor="to">To</Label>
        <Input
          id="to"
          name="to"
          type="date"
          defaultValue={value("to")}
          aria-invalid={rangeError ? true : undefined}
          aria-describedby={rangeError ? "range-error" : undefined}
        />
        {rangeError && (
          <p id="range-error" role="alert" className="text-sm text-destructive">
            {rangeError}
          </p>
        )}
      </div>
      <div className="grid gap-2">
        <Label htmlFor="productId">Product</Label>
        <NativeSelect id="productId" name="productId" defaultValue={value("productId")}>
          <option value="">All Products</option>
          {options.products.map((product) => (
            <option key={product.id} value={product.id}>
              {product.name} ({product.sku}){product.archived ? " · archived" : ""}
            </option>
          ))}
        </NativeSelect>
      </div>
      <div className="grid gap-2">
        <Label htmlFor="type">Type</Label>
        <NativeSelect id="type" name="type" defaultValue={value("type")}>
          <option value="">All types</option>
          {stockMovementTypes.map((type) => (
            <option key={type} value={type}>
              {stockMovementLabels[type]}
            </option>
          ))}
        </NativeSelect>
      </div>
      <div className="grid gap-2">
        <Label htmlFor="userId">User</Label>
        <NativeSelect id="userId" name="userId" defaultValue={value("userId")}>
          <option value="">All Users</option>
          {options.users.map((user) => (
            <option key={user.id} value={user.id}>
              {user.name}
              {user.deactivated ? " · deactivated" : ""}
            </option>
          ))}
        </NativeSelect>
      </div>
      <div className="grid gap-2">
        <Label htmlFor="reason">Adjustment Reason</Label>
        <NativeSelect id="reason" name="reason" defaultValue={value("reason")}>
          <option value="">All reasons</option>
          {adjustmentReasons.map((reason) => (
            <option key={reason} value={reason}>
              {adjustmentReasonLabels[reason]}
            </option>
          ))}
        </NativeSelect>
      </div>
      <div className="flex gap-2 sm:col-span-2 lg:col-span-3">
        <Button type="submit">Apply filters</Button>
        {filtered && (
          <Button asChild variant="ghost">
            <Link to="/history">Clear filters</Link>
          </Button>
        )}
      </div>
    </Form>
  );
}

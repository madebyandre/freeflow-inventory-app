import { type FormEvent, useState } from "react";
import { Form, Link, useNavigation } from "react-router";
import { type MarginItem, type MarginReport, marginPeriodDays } from "../../shared/dashboard";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { describeMarginPeriod, type MarginPeriod, marginQueryString } from "@/lib/margin-period";
import { formatMoney } from "@/lib/money";
import { cn } from "@/lib/utils";

/** Margin over a chosen period, with the Products that earned it ranked as top sellers. */
export function Margin({ report, period, currency }: { report: MarginReport; period: MarginPeriod; currency: string }) {
  const navigation = useNavigation();
  const loading = navigation.state === "loading" && navigation.location.pathname === "/";
  const described = describeMarginPeriod(period);

  return (
    <section aria-labelledby="margin-heading" className="grid gap-3">
      <div className="grid gap-1">
        <h2 id="margin-heading" className="text-lg font-semibold">
          Margin
        </h2>
        <p className="text-sm text-muted-foreground">
          What each Product earned from its Outs: sale price minus what it cost at the time. Top sellers first.
        </p>
      </div>
      <PeriodPicker period={period} />
      <div aria-busy={loading} className={cn("grid gap-3 transition-opacity", loading && "opacity-60")}>
        <p className="grid gap-1 rounded-lg border p-6">
          <span className="text-sm font-medium text-muted-foreground">Margin over {described}</span>
          <span
            className={cn(
              "text-3xl font-semibold tracking-tight tabular-nums break-words",
              report.totalMargin < 0 && "text-destructive",
            )}
          >
            {formatMoney(report.totalMargin, currency)}
          </span>
          {report.totalMargin < 0 && <span className="text-sm text-destructive">Overall, stock sold below cost.</span>}
        </p>
        {report.products.length === 0 ? (
          <p className="rounded-lg border border-dashed p-6 text-muted-foreground">
            No Outs in {described}, so nothing has earned Margin yet.
          </p>
        ) : (
          <TopSellers key={marginQueryString(period)} products={report.products} currency={currency} />
        )}
      </div>
    </section>
  );
}

/** How many top sellers show before "Show all", so the dashboard stays short. */
const topSellersShown = 10;

/** The ranked Products, the first few until the visitor asks for all of them. */
function TopSellers({ products, currency }: { products: MarginItem[]; currency: string }) {
  const [showAll, setShowAll] = useState(false);
  const shown = showAll ? products : products.slice(0, topSellersShown);
  // Losing money ranks last, so the short list says when it's hiding some.
  const hiddenLosses = showAll ? 0 : products.slice(topSellersShown).filter((item) => item.margin < 0).length;

  return (
    <>
      <ol aria-label="Top sellers by Margin" className="divide-y rounded-lg border">
        {shown.map((item, index) => (
          <li key={item.id}>
            <Link
              to={`/products/${item.id}`}
              className="grid grid-cols-[auto_1fr_auto] items-center gap-x-4 gap-y-1 p-4 outline-none hover:bg-muted/50 focus-visible:bg-muted/50 focus-visible:ring-[3px] focus-visible:ring-ring/50"
            >
              <span className="w-6 text-right text-sm text-muted-foreground tabular-nums">{index + 1}</span>
              <span className="min-w-0">
                <span className="block truncate font-medium">{item.name}</span>
                <span className="block text-sm text-muted-foreground tabular-nums">
                  {item.sku} · {item.unitsSold} sold · {formatMoney(item.revenue, currency)} in sales
                </span>
              </span>
              <MarginAmount item={item} currency={currency} />
            </Link>
          </li>
        ))}
      </ol>
      {hiddenLosses > 0 && (
        <p className="text-sm text-destructive">
          {hiddenLosses} more {hiddenLosses === 1 ? "Product" : "Products"} sold below cost
        </p>
      )}
      {products.length > topSellersShown && (
        <Button
          type="button"
          variant="outline"
          aria-expanded={showAll}
          className="justify-self-start"
          onClick={() => setShowAll((all) => !all)}
        >
          {showAll ? "Show the top 10" : `Show all ${products.length} Products`}
        </Button>
      )}
    </>
  );
}

/** Negative Margin is said in words as well as colour, so it isn't missed. */
function MarginAmount({ item, currency }: { item: MarginItem; currency: string }) {
  const amount = formatMoney(item.margin, currency);
  if (item.margin >= 0) return <span className="text-right font-medium tabular-nums">{amount}</span>;
  return (
    <span className="text-right">
      <span className="block font-medium text-destructive tabular-nums">{amount}</span>
      <span className="block text-sm text-destructive">Sold below cost</span>
    </span>
  );
}

/** The presets are links, so each period has its own address; a custom range is a small form. */
function PeriodPicker({ period }: { period: MarginPeriod }) {
  const isCustom = !("days" in period);
  const [showCustom, setShowCustom] = useState(isCustom);
  const optionClass =
    "inline-flex h-8 items-center rounded-md px-3 text-sm font-medium outline-none hover:bg-muted focus-visible:ring-[3px] focus-visible:ring-ring/50 aria-[current=true]:bg-primary aria-[current=true]:text-primary-foreground";

  return (
    <div className="grid gap-3">
      <div
        role="group"
        aria-label="Margin period"
        className="flex flex-wrap gap-1 justify-self-start rounded-lg border p-1"
      >
        {marginPeriodDays.map((days) => (
          <Link
            key={days}
            to={`?${marginQueryString({ days })}`}
            preventScrollReset
            aria-current={"days" in period && period.days === days}
            className={optionClass}
            onClick={() => setShowCustom(false)}
          >
            {days} days
          </Link>
        ))}
        <button
          type="button"
          aria-current={isCustom}
          aria-expanded={showCustom}
          aria-controls="margin-custom-range"
          className={optionClass}
          onClick={() => setShowCustom((shown) => !shown)}
        >
          Custom
        </button>
      </div>
      {showCustom && <CustomRange key={marginQueryString(period)} period={period} />}
    </div>
  );
}

function CustomRange({ period }: { period: MarginPeriod }) {
  const [error, setError] = useState<string>();

  function check(event: FormEvent<HTMLFormElement>) {
    const data = new FormData(event.currentTarget);
    if (String(data.get("from")) > String(data.get("to"))) {
      event.preventDefault();
      setError("The end date can't be before the start date.");
    }
  }

  return (
    <Form
      id="margin-custom-range"
      method="get"
      preventScrollReset
      onSubmit={check}
      className="grid gap-3 rounded-lg border p-4 sm:grid-cols-[1fr_1fr_auto] sm:items-end"
    >
      <div className="grid gap-2">
        <Label htmlFor="margin-from">From</Label>
        <Input id="margin-from" name="from" type="date" required defaultValue={"from" in period ? period.from : ""} />
      </div>
      <div className="grid gap-2">
        <Label htmlFor="margin-to">To</Label>
        <Input
          id="margin-to"
          name="to"
          type="date"
          required
          defaultValue={"to" in period ? period.to : ""}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? "margin-range-error" : undefined}
        />
      </div>
      <Button type="submit" variant="outline">
        Show Margin
      </Button>
      {error && (
        <p id="margin-range-error" role="alert" className="text-sm text-destructive sm:col-span-3">
          {error}
        </p>
      )}
      <p className="text-sm text-muted-foreground sm:col-span-3">Both days are included, counted in UTC.</p>
    </Form>
  );
}

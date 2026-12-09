export function HomePage() {
  return (
    <section aria-labelledby="dashboard-heading" className="grid gap-2">
      <h1 id="dashboard-heading" className="text-2xl font-semibold">
        Dashboard
      </h1>
      <p className="text-muted-foreground">
        Your Stock Value, Low Stock and Dead Stock will appear here once you add Products.
      </p>
    </section>
  );
}

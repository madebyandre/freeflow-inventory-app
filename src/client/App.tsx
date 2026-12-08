export function App() {
  return (
    <div className="min-h-dvh bg-background text-foreground">
      <header className="border-b">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-3">
          <a href="/" className="text-lg font-semibold tracking-tight">
            Freeflow
          </a>
        </div>
      </header>
      <main className="mx-auto max-w-5xl px-4 py-8">
        <h1 className="text-2xl font-semibold">Welcome to Freeflow</h1>
        <p className="mt-2 text-muted-foreground">
          See what's about to run out, what isn't selling, and how much cash is tied up in stock.
        </p>
      </main>
    </div>
  );
}

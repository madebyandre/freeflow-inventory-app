import { Link } from "react-router";

export function NotFoundPage() {
  return (
    <main className="mx-auto grid max-w-md gap-3 px-4 py-20 text-center">
      <h1 className="text-2xl font-semibold">Page not found</h1>
      <p className="text-muted-foreground">That page doesn't exist in Freeflow.</p>
      <Link to="/" className="font-medium underline underline-offset-4">
        Go to your dashboard
      </Link>
    </main>
  );
}

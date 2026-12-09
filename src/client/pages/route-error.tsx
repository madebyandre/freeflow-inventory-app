import { isRouteErrorResponse, Link, useRouteError } from "react-router";
import { ApiError } from "@/api";

/**
 * Shown inside the app's layout when a page can't load: a missing Product
 * reads as "not found", anything else as a failure worth retrying.
 */
export function RouteErrorPage() {
  const error = useRouteError();
  const notFound =
    (error instanceof ApiError && error.status === 404) || (isRouteErrorResponse(error) && error.status === 404);

  return (
    <section aria-labelledby="error-heading" className="grid justify-items-start gap-3">
      <h1 id="error-heading" className="text-2xl font-semibold">
        {notFound ? "Not found" : "Something went wrong"}
      </h1>
      <p className="text-muted-foreground">
        {notFound
          ? "It may have been removed, or the link is wrong."
          : error instanceof ApiError
            ? error.message
            : "Please reload the page and try again."}
      </p>
      <Link to="/" className="font-medium underline underline-offset-4">
        Go to your dashboard
      </Link>
    </section>
  );
}

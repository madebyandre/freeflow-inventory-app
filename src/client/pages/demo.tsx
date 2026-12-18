import { Link, useRouteError } from "react-router";
import { ApiError } from "@/api";
import { AuthLayout } from "@/components/auth-layout";
import { Spinner } from "@/components/ui/spinner";

/** Shown while the Demo Business is being created. */
export function DemoStartingPage() {
  return (
    <p role="status" className="flex min-h-dvh items-center justify-center gap-3 px-4 text-muted-foreground">
      <Spinner className="size-5" />
      Setting up your demo…
    </p>
  );
}

/** Shown when a demo couldn't be started, most often because the limits are reached. */
export function DemoRefusedPage() {
  const error = useRouteError();
  return (
    <AuthLayout
      title="No demo right now"
      description={error instanceof ApiError ? error.message : "Something went wrong. Please try again."}
      footer={
        <a href="/" className="font-medium text-foreground underline underline-offset-4">
          Back to the home page
        </a>
      }
    >
      <p className="text-sm text-muted-foreground">
        You can also{" "}
        <Link to="/sign-up" className="font-medium text-foreground underline underline-offset-4">
          Create an account
        </Link>{" "}
        and use Freeflow with your own Products.
      </p>
    </AuthLayout>
  );
}

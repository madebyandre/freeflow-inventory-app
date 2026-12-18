import { Outlet } from "react-router";
import { NavigationProgress } from "@/components/navigation-progress";
import { Spinner } from "@/components/ui/spinner";

/** Wraps every page, so the loading bar works everywhere, signed in or not. */
export function RootLayout() {
  return (
    <>
      <NavigationProgress />
      <Outlet />
    </>
  );
}

/** Shown while the app finds out who is signed in and loads the first page. */
export function LoadingApp() {
  return (
    <div role="status" className="flex min-h-dvh items-center justify-center gap-3 text-muted-foreground">
      <Spinner className="size-5" />
      Loading Freeflow…
    </div>
  );
}

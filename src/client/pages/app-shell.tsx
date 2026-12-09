import { useState } from "react";
import { Outlet, useLoaderData, useNavigate } from "react-router";
import { api, type Me } from "@/api";
import { Button } from "@/components/ui/button";

/** Layout for signed-in pages: the Business's name, the User, and Log out. */
export function AppShell() {
  const me = useLoaderData() as Me;
  const navigate = useNavigate();
  const [loggingOut, setLoggingOut] = useState(false);

  async function logOut() {
    setLoggingOut(true);
    try {
      await api("/session", { method: "DELETE" });
    } finally {
      navigate("/log-in", { replace: true });
    }
  }

  return (
    <div className="min-h-dvh">
      <header className="border-b">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-4 px-4 py-3">
          <div className="min-w-0">
            <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Freeflow</p>
            <p className="truncate font-semibold">{me.business.name}</p>
          </div>
          <div className="flex items-center gap-3">
            <span className="hidden text-sm text-muted-foreground sm:inline">{me.user.name}</span>
            <Button variant="outline" size="sm" onClick={logOut} disabled={loggingOut}>
              Log out
            </Button>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-5xl px-4 py-8">
        <Outlet />
      </main>
    </div>
  );
}

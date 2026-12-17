import { useState } from "react";
import { Link, NavLink, Outlet, useLoaderData, useNavigate } from "react-router";
import { api, type Me } from "@/api";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/** Layout for signed-in pages: the Business's name, navigation for the User's role, and Log out. */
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

  const links = [
    { to: "/", label: "Dashboard", end: true },
    { to: "/products", label: "Products", end: false },
    { to: "/record", label: "Record", end: false },
    { to: "/history", label: "History", end: false },
    ...(me.user.role === "admin"
      ? [
          { to: "/users", label: "Users", end: false },
          { to: "/settings", label: "Settings", end: false },
        ]
      : []),
  ];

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
        <nav aria-label="Main" className="mx-auto max-w-5xl px-4">
          <ul className="flex gap-1 overflow-x-auto">
            {links.map((link) => (
              <li key={link.to}>
                <NavLink
                  to={link.to}
                  end={link.end}
                  className={({ isActive }) =>
                    cn(
                      "inline-block border-b-2 px-2 py-2 text-sm font-medium whitespace-nowrap sm:px-3",
                      isActive
                        ? "border-foreground text-foreground"
                        : "border-transparent text-muted-foreground hover:text-foreground",
                    )
                  }
                >
                  {link.label}
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>
      </header>
      {me.business.isDemo && (
        <aside aria-label="Demo" className="border-b bg-muted">
          <p className="mx-auto max-w-5xl px-4 py-2 text-sm">
            You're in a demo with made-up data, deleted after a day.{" "}
            <Link to="/sign-up" className="font-medium underline underline-offset-4">
              Sign up
            </Link>{" "}
            to track your own stock.
          </p>
        </aside>
      )}
      <main className="mx-auto max-w-5xl px-4 py-8">
        <Outlet />
      </main>
    </div>
  );
}

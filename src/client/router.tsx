import { createBrowserRouter, type LoaderFunctionArgs, redirect } from "react-router";
import type { BusinessUser } from "../shared/actor";
import { ApiError, api, type Me } from "@/api";
import { AppShell } from "@/pages/app-shell";
import { ChangePasswordPage } from "@/pages/change-password";
import { HomePage } from "@/pages/home";
import { LogInPage } from "@/pages/log-in";
import { NotFoundPage } from "@/pages/not-found";
import { SignUpPage } from "@/pages/sign-up";
import { UsersPage } from "@/pages/users";

/** The signed-in User, or a redirect to log in. */
async function loadMe(): Promise<Me> {
  try {
    return await api<Me>("/me");
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) throw redirect("/log-in");
    throw error;
  }
}

/** Signed-in pages: a temporary password must be replaced before anything else. */
async function requireMe(): Promise<Me> {
  const me = await loadMe();
  if (me.user.mustChangePassword) throw redirect("/change-password");
  return me;
}

/** Signed-out pages skip straight to the app when already signed in. */
async function redirectIfSignedIn(): Promise<null> {
  try {
    await api<Me>("/me");
  } catch {
    return null;
  }
  throw redirect("/");
}

/** Admin-only pages send Staff back to the dashboard. */
async function loadUsers({ request }: LoaderFunctionArgs): Promise<BusinessUser[]> {
  const me = await requireMe();
  if (me.user.role !== "admin") throw redirect("/");
  return api<BusinessUser[]>("/users", { signal: request.signal });
}

export const router = createBrowserRouter(
  [
    { path: "/log-in", loader: redirectIfSignedIn, element: <LogInPage /> },
    { path: "/sign-up", loader: redirectIfSignedIn, element: <SignUpPage /> },
    { path: "/change-password", loader: loadMe, element: <ChangePasswordPage /> },
    {
      id: "signed-in",
      path: "/",
      loader: requireMe,
      element: <AppShell />,
      children: [
        { index: true, element: <HomePage /> },
        { path: "users", loader: loadUsers, element: <UsersPage /> },
      ],
    },
    { path: "*", element: <NotFoundPage /> },
  ],
  { basename: "/app" },
);

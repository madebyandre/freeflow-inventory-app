import { createBrowserRouter, redirect } from "react-router";
import { ApiError, api, type Me } from "@/api";
import { AppShell } from "@/pages/app-shell";
import { HomePage } from "@/pages/home";
import { LogInPage } from "@/pages/log-in";
import { NotFoundPage } from "@/pages/not-found";
import { SignUpPage } from "@/pages/sign-up";

/** Signed-in pages need a session; without one, go to log in. */
async function requireMe(): Promise<Me> {
  try {
    return await api<Me>("/me");
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) throw redirect("/log-in");
    throw error;
  }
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

export const router = createBrowserRouter(
  [
    { path: "/log-in", loader: redirectIfSignedIn, element: <LogInPage /> },
    { path: "/sign-up", loader: redirectIfSignedIn, element: <SignUpPage /> },
    {
      path: "/",
      loader: requireMe,
      element: <AppShell />,
      children: [{ index: true, element: <HomePage /> }],
    },
    { path: "*", element: <NotFoundPage /> },
  ],
  { basename: "/app" },
);

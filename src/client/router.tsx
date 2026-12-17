import { createBrowserRouter, type LoaderFunctionArgs, redirect } from "react-router";
import type { BusinessUser } from "../shared/actor";
import type { Dashboard, MarginReport } from "../shared/dashboard";
import type { Product } from "../shared/product";
import type { BusinessSettings } from "../shared/settings";
import type { MovementFilterOptions, MovementPage, StockMovement } from "../shared/stock-movement";
import { ApiError, api, type Me } from "@/api";
import { historyFilterQuery } from "@/lib/history-filters";
import { marginPeriodFromUrl, marginQueryString } from "@/lib/margin-period";
import { ArchivedProductsPage } from "@/pages/archived-products";
import { AppShell } from "@/pages/app-shell";
import { ChangePasswordPage } from "@/pages/change-password";
import { DemoRefusedPage, DemoStartingPage } from "@/pages/demo";
import { type HomeData, HomePage } from "@/pages/home";
import { type HistoryData, HistoryPage } from "@/pages/history";
import { ImportProductsPage } from "@/pages/import-products";
import { LogInPage } from "@/pages/log-in";
import { NotFoundPage } from "@/pages/not-found";
import { ProductDetailPage, type ProductDetailData } from "@/pages/product-detail";
import { ProductFormPage, type ProductFormData } from "@/pages/product-form";
import { ProductsPage, type ProductsData } from "@/pages/products";
import { RecordChooseProductPage } from "@/pages/record-choose-product";
import { RecordMovementPage } from "@/pages/record-movement";
import { RouteErrorPage } from "@/pages/route-error";
import { SettingsPage } from "@/pages/settings";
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

/**
 * Signed-out pages skip straight to the app when already signed in. A demo
 * visitor stays, so they can sign up or log in to a Business of their own.
 */
async function redirectIfSignedIn(): Promise<null> {
  let me: Me;
  try {
    me = await api<Me>("/me");
  } catch {
    return null;
  }
  if (me.business.isDemo) return null;
  throw redirect("/");
}

/** "Try the demo": opens the app in a new Demo Business, or as whoever is already signed in. */
async function startDemo(): Promise<never> {
  try {
    await api<Me>("/me");
  } catch (error) {
    if (!(error instanceof ApiError && error.status === 401)) throw error;
    await api("/demo", { method: "POST" });
  }
  throw redirect("/");
}

/** Admin-only pages send Staff back to the dashboard. */
async function requireAdmin(): Promise<void> {
  const me = await requireMe();
  if (me.user.role !== "admin") throw redirect("/");
}

async function requireAdminPage(): Promise<null> {
  await requireAdmin();
  return null;
}

async function loadUsers({ request }: LoaderFunctionArgs): Promise<BusinessUser[]> {
  await requireAdmin();
  return api<BusinessUser[]>("/users", { signal: request.signal });
}

async function loadSettings({ request }: LoaderFunctionArgs): Promise<BusinessSettings> {
  await requireAdmin();
  return api<BusinessSettings>("/settings", { signal: request.signal });
}

async function loadDashboard({ request }: LoaderFunctionArgs): Promise<HomeData> {
  const period = marginPeriodFromUrl(new URL(request.url).searchParams);
  const [dashboard, margin] = await Promise.all([
    api<Dashboard>("/dashboard", { signal: request.signal }),
    api<MarginReport>(`/dashboard/margin?${marginQueryString(period)}`, { signal: request.signal }),
  ]);
  return { dashboard, margin, period };
}

async function loadHistory({ request }: LoaderFunctionArgs): Promise<HistoryData> {
  const query = historyFilterQuery(new URL(request.url).searchParams);
  const [firstPage, options] = await Promise.all([
    api<MovementPage>(`/movements?${query}`, { signal: request.signal }),
    api<MovementFilterOptions>("/movements/filters", { signal: request.signal }),
  ]);
  return { firstPage, options, query };
}

function loadCategories(signal: AbortSignal): Promise<string[]> {
  return api<string[]>("/products/categories", { signal });
}

async function loadProducts({ request }: LoaderFunctionArgs): Promise<ProductsData> {
  const query = new URL(request.url).searchParams;
  const params = new URLSearchParams();
  for (const key of ["search", "category"]) {
    const value = query.get(key)?.trim();
    if (value) params.set(key, value);
  }
  const [products, categories] = await Promise.all([
    api<Product[]>(`/products?${params}`, { signal: request.signal }),
    loadCategories(request.signal),
  ]);
  return { products, categories };
}

async function loadProduct({ params, request }: LoaderFunctionArgs): Promise<Product> {
  return api<Product>(`/products/${params.productId}`, { signal: request.signal });
}

async function loadArchivedProducts({ request }: LoaderFunctionArgs): Promise<Product[]> {
  await requireAdmin();
  return api<Product[]>("/products?archived=true", { signal: request.signal });
}

/** Stock can't be recorded against an Archived Product, so its page is the detail page. */
async function loadProductToRecord(args: LoaderFunctionArgs): Promise<Product> {
  const product = await loadProduct(args);
  if (product.archived) throw redirect(`/products/${product.id}`);
  return product;
}

async function loadProductDetail(args: LoaderFunctionArgs): Promise<ProductDetailData> {
  const [product, movements] = await Promise.all([
    loadProduct(args),
    api<StockMovement[]>(`/products/${args.params.productId}/movements`, { signal: args.request.signal }),
  ]);
  return { product, movements };
}

async function loadProductSearch({ request }: LoaderFunctionArgs): Promise<Product[]> {
  const search = new URL(request.url).searchParams.get("search")?.trim();
  const params = new URLSearchParams(search ? { search } : {});
  return api<Product[]>(`/products?${params}`, { signal: request.signal });
}

async function loadProductForm(args: LoaderFunctionArgs): Promise<ProductFormData> {
  await requireAdmin();
  const [product, categories] = await Promise.all([
    args.params.productId ? loadProduct(args) : undefined,
    loadCategories(args.request.signal),
  ]);
  return { product, categories };
}

export const router = createBrowserRouter(
  [
    { path: "/log-in", loader: redirectIfSignedIn, element: <LogInPage /> },
    { path: "/sign-up", loader: redirectIfSignedIn, element: <SignUpPage /> },
    {
      path: "/demo",
      loader: startDemo,
      HydrateFallback: DemoStartingPage,
      errorElement: <DemoRefusedPage />,
    },
    { path: "/change-password", loader: loadMe, element: <ChangePasswordPage /> },
    {
      id: "signed-in",
      path: "/",
      loader: requireMe,
      element: <AppShell />,
      children: [
        {
          errorElement: <RouteErrorPage />,
          children: [
            { index: true, loader: loadDashboard, element: <HomePage /> },
            { path: "history", loader: loadHistory, element: <HistoryPage /> },
            { path: "products", loader: loadProducts, element: <ProductsPage /> },
            { path: "products/new", loader: loadProductForm, element: <ProductFormPage /> },
            { path: "products/archived", loader: loadArchivedProducts, element: <ArchivedProductsPage /> },
            { path: "products/import", loader: requireAdminPage, element: <ImportProductsPage /> },
            { path: "products/:productId", loader: loadProductDetail, element: <ProductDetailPage /> },
            { path: "products/:productId/record", loader: loadProductToRecord, element: <RecordMovementPage /> },
            { path: "record", loader: loadProductSearch, element: <RecordChooseProductPage /> },
            { path: "products/:productId/edit", loader: loadProductForm, element: <ProductFormPage /> },
            { path: "users", loader: loadUsers, element: <UsersPage /> },
            { path: "settings", loader: loadSettings, element: <SettingsPage /> },
          ],
        },
      ],
    },
    { path: "*", element: <NotFoundPage /> },
  ],
  { basename: "/app" },
);

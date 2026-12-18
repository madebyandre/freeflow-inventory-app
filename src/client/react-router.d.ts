// With the data router (RouterProvider), navigate() returns a promise that
// settles once the next page has loaded. React Router's types leave it as void.
import "react-router";

declare module "react-router" {
  interface NavigateFunction {
    (to: To, options?: NavigateOptions): Promise<void>;
    (delta: number): Promise<void>;
  }
}

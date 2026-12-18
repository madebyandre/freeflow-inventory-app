import { Link, useNavigate } from "react-router";
import { api } from "@/api";
import { AuthLayout } from "@/components/auth-layout";
import { FormError } from "@/components/form-error";
import { FormField } from "@/components/form-field";
import { Button } from "@/components/ui/button";
import { useFormSubmit } from "@/hooks/use-form-submit";
import { useRedirectIfSignedIn } from "@/hooks/use-redirect-if-signed-in";

export function LogInPage() {
  useRedirectIfSignedIn();
  const navigate = useNavigate();
  const { onSubmit, submitting, fieldErrors, formError, errorRef } = useFormSubmit(async (form) => {
    await api("/session", {
      method: "POST",
      body: { email: form.get("email"), password: form.get("password") },
    });
    await navigate("/", { replace: true });
  });

  return (
    <AuthLayout
      title="Log in"
      description="Welcome back. Log in to see your stock."
      footer={
        <>
          New to Freeflow?{" "}
          <Link to="/sign-up" className="font-medium text-foreground underline underline-offset-4">
            Create an account
          </Link>
        </>
      }
    >
      <form className="grid gap-4" onSubmit={onSubmit} noValidate>
        <FormError message={formError} ref={errorRef} />
        <FormField
          name="email"
          label="Email"
          type="email"
          autoComplete="email"
          required
          error={fieldErrors.email}
        />
        <FormField
          name="password"
          label="Password"
          type="password"
          autoComplete="current-password"
          required
          error={fieldErrors.password}
        />
        <Button type="submit" loading={submitting} className="w-full">
          {submitting ? "Logging in…" : "Log in"}
        </Button>
      </form>
    </AuthLayout>
  );
}

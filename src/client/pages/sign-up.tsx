import { useMemo } from "react";
import { Link, useNavigate } from "react-router";
import { api } from "@/api";
import { AuthLayout } from "@/components/auth-layout";
import { FormError } from "@/components/form-error";
import { FormField } from "@/components/form-field";
import { Button } from "@/components/ui/button";
import { useFormSubmit } from "@/hooks/use-form-submit";
import { Label } from "@/components/ui/label";

export function SignUpPage() {
  const navigate = useNavigate();
  const currencies = useCurrencies();
  const { onSubmit, submitting, fieldErrors, formError, errorRef } = useFormSubmit(async (form) => {
    await api("/sign-up", {
      method: "POST",
      body: {
        businessName: form.get("businessName"),
        currency: form.get("currency"),
        name: form.get("name"),
        email: form.get("email"),
        password: form.get("password"),
      },
    });
    navigate("/", { replace: true });
  });

  return (
    <AuthLayout
      title="Create your account"
      description="Set up your Business and start tracking your stock."
      footer={
        <>
          Already have an account?{" "}
          <Link to="/log-in" className="font-medium text-foreground underline underline-offset-4">
            Log in
          </Link>
        </>
      }
    >
      <form className="grid gap-4" onSubmit={onSubmit} noValidate>
        <FormError message={formError} ref={errorRef} />
        <FormField
          name="businessName"
          label="Business name"
          autoComplete="organization"
          required
          error={fieldErrors.businessName}
        />
        <div className="grid gap-2">
          <Label htmlFor="currency">Currency</Label>
          <select
            id="currency"
            name="currency"
            defaultValue="EUR"
            aria-describedby="currency-hint"
            aria-invalid={fieldErrors.currency ? true : undefined}
            className="h-9 w-full rounded-md border border-input bg-transparent px-3 text-sm shadow-xs outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 aria-invalid:border-destructive"
          >
            {currencies.map(({ code, label }) => (
              <option key={code} value={code}>
                {label}
              </option>
            ))}
          </select>
          <p id="currency-hint" className="text-sm text-muted-foreground">
            All prices use this currency. It can't be changed later.
          </p>
          {fieldErrors.currency && <p className="text-sm text-destructive">{fieldErrors.currency}</p>}
        </div>
        <FormField name="name" label="Your name" autoComplete="name" required error={fieldErrors.name} />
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
          autoComplete="new-password"
          required
          minLength={8}
          hint="At least 8 characters."
          error={fieldErrors.password}
        />
        <Button type="submit" disabled={submitting} className="w-full">
          {submitting ? "Creating account…" : "Create account"}
        </Button>
      </form>
    </AuthLayout>
  );
}

function useCurrencies() {
  return useMemo(() => {
    const names = new Intl.DisplayNames(["en"], { type: "currency" });
    return Intl.supportedValuesOf("currency")
      .map((code) => ({ code, label: `${code} — ${names.of(code) ?? code}` }))
      .sort((a, b) => a.code.localeCompare(b.code));
  }, []);
}

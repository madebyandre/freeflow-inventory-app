import { useMemo } from "react";
import { Link, useNavigate } from "react-router";
import { api } from "@/api";
import { AuthLayout } from "@/components/auth-layout";
import { FormError } from "@/components/form-error";
import { FormField } from "@/components/form-field";
import { NativeSelect } from "@/components/native-select";
import { Button } from "@/components/ui/button";
import { currencyOptions, defaultCurrency } from "@/lib/currencies";
import { useFormSubmit } from "@/hooks/use-form-submit";
import { useRedirectIfSignedIn } from "@/hooks/use-redirect-if-signed-in";
import { Label } from "@/components/ui/label";

export function SignUpPage() {
  useRedirectIfSignedIn();
  const navigate = useNavigate();
  const currencies = useMemo(() => currencyOptions(), []);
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
    await navigate("/", { replace: true });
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
          <NativeSelect
            id="currency"
            name="currency"
            defaultValue={defaultCurrency}
            aria-describedby="currency-hint"
            aria-invalid={fieldErrors.currency ? true : undefined}
          >
            {currencies.map(({ code, label }) => (
              <option key={code} value={code}>
                {label}
              </option>
            ))}
          </NativeSelect>
          <p id="currency-hint" className="text-sm text-muted-foreground">
            All prices use this currency. You can change it later in Settings.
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
        <Button type="submit" loading={submitting} className="w-full">
          {submitting ? "Creating account…" : "Create account"}
        </Button>
      </form>
    </AuthLayout>
  );
}

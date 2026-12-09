import { useLoaderData, useNavigate } from "react-router";
import { api, type Me } from "@/api";
import { AuthLayout } from "@/components/auth-layout";
import { FormError } from "@/components/form-error";
import { FormField } from "@/components/form-field";
import { Button } from "@/components/ui/button";
import { useFormSubmit } from "@/hooks/use-form-submit";

/** Where a User with a temporary password must go before anything else. */
export function ChangePasswordPage() {
  const me = useLoaderData() as Me;
  const navigate = useNavigate();
  const { onSubmit, submitting, fieldErrors, formError, errorRef } = useFormSubmit(async (form) => {
    await api("/me/password", {
      method: "POST",
      body: { currentPassword: form.get("currentPassword"), newPassword: form.get("newPassword") },
    });
    navigate("/", { replace: true });
  });

  return (
    <AuthLayout
      title="Choose a new password"
      description={
        me.user.mustChangePassword
          ? `${me.user.name}, your password was set by an Admin. Choose your own to continue.`
          : "Change the password you use to log in."
      }
      footer={`Signed in as ${me.user.email}`}
    >
      <form className="grid gap-4" onSubmit={onSubmit} noValidate>
        <FormError message={formError} ref={errorRef} />
        <FormField
          name="currentPassword"
          label="Current password"
          type="password"
          autoComplete="current-password"
          required
          hint={me.user.mustChangePassword ? "The temporary password you were given." : undefined}
          error={fieldErrors.currentPassword}
        />
        <FormField
          name="newPassword"
          label="New password"
          type="password"
          autoComplete="new-password"
          required
          minLength={8}
          hint="At least 8 characters."
          error={fieldErrors.newPassword}
        />
        <Button type="submit" disabled={submitting} className="w-full">
          {submitting ? "Saving…" : "Save new password"}
        </Button>
      </form>
    </AuthLayout>
  );
}

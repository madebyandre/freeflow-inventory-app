import { useState } from "react";
import { useLoaderData, useRevalidator } from "react-router";
import { type BusinessSettings, deadStockWindowLimits } from "../../shared/settings";
import { api } from "@/api";
import { FormError } from "@/components/form-error";
import { FormField } from "@/components/form-field";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { useFormSubmit } from "@/hooks/use-form-submit";
import { formatDays } from "@/lib/days";

const { min, max } = deadStockWindowLimits;

/** Admin-only: the Business's settings. */
export function SettingsPage() {
  const settings = useLoaderData() as BusinessSettings;
  const { revalidate } = useRevalidator();
  const [saved, setSaved] = useState<number>();

  const { onSubmit, submitting, fieldErrors, formError, errorRef } = useFormSubmit(async (form) => {
    setSaved(undefined);
    const typed = String(form.get("deadStockWindowDays") ?? "").trim();
    // An empty or non-numeric entry goes as null, so the server explains what's missing.
    const deadStockWindowDays = typed === "" || Number.isNaN(Number(typed)) ? null : Number(typed);
    const updated = await api<BusinessSettings>("/settings", { method: "PATCH", body: { deadStockWindowDays } });
    setSaved(updated.deadStockWindowDays);
    await revalidate();
  });

  return (
    <section aria-labelledby="settings-heading" className="grid max-w-xl gap-6">
      <div className="grid gap-1">
        <h1 id="settings-heading" className="text-2xl font-semibold">
          Settings
        </h1>
        <p className="text-muted-foreground">Only Admins can change these.</p>
      </div>

      <div role="status" className="empty:hidden">
        {saved !== undefined && (
          <Alert>
            <AlertDescription>
              Saved. Dead Stock now means no Out in the last {formatDays(saved)}.
            </AlertDescription>
          </Alert>
        )}
      </div>

      <form className="grid gap-4" onSubmit={onSubmit} noValidate>
        <FormError message={formError} ref={errorRef} />
        <FormField
          name="deadStockWindowDays"
          label="Dead Stock Window (days)"
          type="number"
          inputMode="numeric"
          min={min}
          max={max}
          step={1}
          defaultValue={settings.deadStockWindowDays}
          className="max-w-32"
          hint={`A Product with stock on hand and no Out for longer than this counts as Dead Stock. Choose ${min} to ${max} days.`}
          error={fieldErrors.deadStockWindowDays}
        />
        <Button type="submit" className="justify-self-start" disabled={submitting}>
          {submitting ? "Saving…" : "Save"}
        </Button>
      </form>

      <dl className="grid gap-1 border-t pt-6">
        <dt className="text-sm font-medium">Currency</dt>
        <dd className="text-muted-foreground">
          {settings.currency}. It's set at sign-up and can't be changed.
        </dd>
      </dl>
    </section>
  );
}

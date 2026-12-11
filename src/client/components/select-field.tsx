import type { ComponentProps, ReactNode } from "react";
import { NativeSelect } from "@/components/native-select";
import { Label } from "@/components/ui/label";

interface SelectFieldProps extends ComponentProps<typeof NativeSelect> {
  name: string;
  label: string;
  error?: string;
  hint?: ReactNode;
}

/** A labelled select whose hint and error are announced to screen readers, like FormField. */
export function SelectField({ name, label, error, hint, children, ...selectProps }: SelectFieldProps) {
  const hintId = hint ? `${name}-hint` : undefined;
  const errorId = error ? `${name}-error` : undefined;
  return (
    <div className="grid content-start gap-2">
      <Label htmlFor={name}>{label}</Label>
      <NativeSelect
        id={name}
        name={name}
        aria-invalid={error ? true : undefined}
        aria-describedby={[hintId, errorId].filter(Boolean).join(" ") || undefined}
        {...selectProps}
      >
        {children}
      </NativeSelect>
      {hint && (
        <p id={hintId} className="text-sm text-muted-foreground">
          {hint}
        </p>
      )}
      {error && (
        <p id={errorId} className="text-sm text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}

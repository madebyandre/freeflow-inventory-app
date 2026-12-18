import { type ComponentProps, type ReactNode, useState } from "react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

interface FormFieldProps extends ComponentProps<typeof Input> {
  name: string;
  label: string;
  error?: string;
  hint?: ReactNode;
}

/**
 * A labelled input whose hint and error are announced to screen readers.
 * A password field gets a button to show what's been typed.
 */
export function FormField({ name, label, error, hint, className, type, ...inputProps }: FormFieldProps) {
  const hintId = hint ? `${name}-hint` : undefined;
  const errorId = error ? `${name}-error` : undefined;
  const isPassword = type === "password";
  const [shown, setShown] = useState(false);
  const input = (
    <Input
      id={name}
      name={name}
      type={isPassword && shown ? "text" : type}
      aria-invalid={error ? true : undefined}
      aria-describedby={[hintId, errorId].filter(Boolean).join(" ") || undefined}
      className={cn(isPassword && "pr-11", className)}
      // A shown password is plain text, which phones would otherwise capitalise and autocorrect.
      {...(isPassword && shown ? { autoCapitalize: "none", autoCorrect: "off", spellCheck: false } : {})}
      {...inputProps}
    />
  );
  return (
    <div className="grid content-start gap-2">
      <Label htmlFor={name}>{label}</Label>
      {isPassword ? (
        <div className="relative">
          {input}
          <button
            type="button"
            aria-label={`${shown ? "Hide" : "Show"} ${label.toLowerCase()}`}
            aria-pressed={shown}
            onClick={() => setShown((visible) => !visible)}
            className="absolute inset-y-0 right-0 flex w-11 items-center justify-center rounded-md text-muted-foreground outline-none hover:text-foreground focus-visible:ring-[3px] focus-visible:ring-ring/50"
          >
            <EyeIcon crossedOut={shown} />
          </button>
        </div>
      ) : (
        input
      )}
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

/** An eye, crossed out while the password is showing. Decoration: the button carries the label. */
function EyeIcon({ crossedOut }: { crossedOut: boolean }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
      className="size-5"
    >
      <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z" />
      <circle cx="12" cy="12" r="3" />
      {crossedOut && <path d="M4 4l16 16" />}
    </svg>
  );
}

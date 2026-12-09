import type { Ref } from "react";
import { Alert, AlertDescription } from "@/components/ui/alert";

/** The form-level error message. It can take focus so it's announced after a failed submit. */
export function FormError({ message, ref }: { message?: string; ref?: Ref<HTMLDivElement> }) {
  if (!message) return null;
  return (
    <Alert variant="destructive" role="alert" tabIndex={-1} ref={ref} className="outline-none">
      <AlertDescription>{message}</AlertDescription>
    </Alert>
  );
}

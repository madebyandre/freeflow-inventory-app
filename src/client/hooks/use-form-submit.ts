import { type FormEvent, useEffect, useRef, useState } from "react";
import { ApiError } from "@/api";

/**
 * Runs a form's submit action and turns API errors into a form-level message
 * plus per-field messages. After a failed submit, focus moves to the error
 * message so keyboard and screen-reader users hear what went wrong.
 */
export function useFormSubmit(action: (form: FormData) => Promise<void>) {
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string>();
  const [submitting, setSubmitting] = useState(false);
  const [failures, setFailures] = useState(0);
  const errorRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (failures > 0) errorRef.current?.focus();
  }, [failures]);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setSubmitting(true);
    setFieldErrors({});
    setFormError(undefined);
    try {
      await action(form);
    } catch (error) {
      if (error instanceof ApiError) {
        setFieldErrors(error.fields);
        setFormError(error.code === "validation_error" ? "Please fix the fields below." : error.message);
      } else {
        setFormError("Something went wrong. Please try again.");
      }
      setFailures((count) => count + 1);
    } finally {
      setSubmitting(false);
    }
  }

  return { onSubmit, submitting, fieldErrors, formError, errorRef };
}

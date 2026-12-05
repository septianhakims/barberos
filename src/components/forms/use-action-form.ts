"use client";

import { useState, useTransition } from "react";
import type { FieldPath, FieldValues, UseFormReturn } from "react-hook-form";
import { isRedirectError } from "next/dist/client/components/redirect-error";
import type { ActionResult } from "@/lib/action-result";

/**
 * Bridges a React Hook Form instance and a Server Action returning ActionResult.
 * - Server field errors are pushed into RHF (setError) so they render inline.
 * - A form-level error/success message is exposed for an alert banner.
 * - `redirect()` thrown by the action is re-thrown so Next.js navigates.
 */
export function useActionForm<TValues extends FieldValues, TData = undefined>(
  form: UseFormReturn<TValues>,
  action: (values: TValues) => Promise<ActionResult<TData>>,
  options: { onSuccess?: (result: { data: TData; message?: string }) => void } = {},
) {
  const [pending, startTransition] = useTransition();
  const [formError, setFormError] = useState<string | null>(null);
  const [formSuccess, setFormSuccess] = useState<string | null>(null);

  const submit = form.handleSubmit((values) => {
    setFormError(null);
    setFormSuccess(null);
    startTransition(async () => {
      try {
        const result = await action(values);
        if (!result) return; // action redirected
        if (result.ok) {
          setFormSuccess(result.message ?? null);
          options.onSuccess?.({ data: result.data, message: result.message });
          return;
        }
        setFormError(result.error);
        for (const [name, message] of Object.entries(result.fieldErrors ?? {})) {
          if (name in values) form.setError(name as FieldPath<TValues>, { type: "server", message });
        }
      } catch (err) {
        if (isRedirectError(err)) throw err;
        console.error(err);
        setFormError("Something went wrong. Please try again.");
      }
    });
  });

  return { submit, pending, formError, formSuccess, setFormError, setFormSuccess };
}

"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { FieldGroup } from "@/components/ui/field";
import { FormAlert, TextField } from "@/components/forms/form-fields";
import { useActionForm } from "@/components/forms/use-action-form";
import {
  forgotPasswordSchema,
  resetPasswordSchema,
  type ForgotPasswordInput,
  type ResetPasswordInput,
} from "@/lib/validation/auth";
import { requestPasswordResetAction, resetPasswordAction } from "@/server/actions/auth";

export function ForgotPasswordForm() {
  const form = useForm<ForgotPasswordInput>({
    resolver: zodResolver(forgotPasswordSchema),
    defaultValues: { email: "" },
  });
  const { submit, pending, formError, formSuccess } = useActionForm(form, requestPasswordResetAction);

  if (formSuccess) {
    return (
      <div className="space-y-6">
        <FormAlert message={formSuccess} tone="success" />
        <p className="text-sm text-muted-foreground">
          The link is valid for one hour. Didn&apos;t get it? Check your spam folder or contact the shop.
        </p>
        <Button asChild variant="outline" size="lg" className="w-full">
          <Link href="/login">Back to sign in</Link>
        </Button>
      </div>
    );
  }

  return (
    <form onSubmit={submit} noValidate className="space-y-6">
      <FormAlert message={formError} />
      <FieldGroup>
        <TextField control={form.control} name="email" label="Email" type="email" autoComplete="email" autoFocus />
      </FieldGroup>
      <Button type="submit" size="lg" className="h-12 w-full text-base" disabled={pending}>
        {pending && <Spinner />}
        Send reset link
      </Button>
    </form>
  );
}

export function ResetPasswordForm({ token }: { token: string }) {
  const router = useRouter();
  const form = useForm<ResetPasswordInput>({
    resolver: zodResolver(resetPasswordSchema),
    defaultValues: { token, password: "", confirmPassword: "" },
  });
  const { submit, pending, formError } = useActionForm(form, resetPasswordAction, {
    onSuccess: () => router.push("/login?reset=1"),
  });

  return (
    <form onSubmit={submit} noValidate className="space-y-6">
      <FormAlert message={formError} />
      <FieldGroup>
        <TextField
          control={form.control}
          name="password"
          label="New password"
          type="password"
          autoComplete="new-password"
          autoFocus
          description="At least 8 characters, with a letter and a number."
        />
        <TextField
          control={form.control}
          name="confirmPassword"
          label="Confirm new password"
          type="password"
          autoComplete="new-password"
        />
      </FieldGroup>
      <Button type="submit" size="lg" className="h-12 w-full text-base" disabled={pending}>
        {pending && <Spinner />}
        Update password
      </Button>
    </form>
  );
}

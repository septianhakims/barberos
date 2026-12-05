"use client";

import Link from "next/link";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { FieldGroup } from "@/components/ui/field";
import { FormAlert, TextField } from "@/components/forms/form-fields";
import { useActionForm } from "@/components/forms/use-action-form";
import { loginSchema, type LoginInput } from "@/lib/validation/auth";
import { loginAction } from "@/server/actions/auth";

export function LoginForm({ next, notice }: { next: string | null; notice?: string | null }) {
  const form = useForm<LoginInput>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: "", password: "" },
  });
  const { submit, pending, formError } = useActionForm(form, (values) => loginAction(values, next));

  return (
    <form onSubmit={submit} noValidate className="space-y-6">
      <FormAlert message={notice} tone="success" />
      <FormAlert message={formError} />
      <FieldGroup>
        <TextField control={form.control} name="email" label="Email" type="email" autoComplete="email" autoFocus />
        <TextField
          control={form.control}
          name="password"
          label="Password"
          type="password"
          autoComplete="current-password"
        />
      </FieldGroup>
      <div className="flex justify-end">
        <Link href="/forgot-password" className="text-sm text-muted-foreground hover:text-primary">
          Forgot password?
        </Link>
      </div>
      <Button type="submit" size="lg" className="h-12 w-full text-base" disabled={pending}>
        {pending && <Spinner />}
        Sign in
      </Button>
    </form>
  );
}

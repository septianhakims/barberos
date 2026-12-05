"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { FieldGroup } from "@/components/ui/field";
import { Spinner } from "@/components/ui/spinner";
import { Switch } from "@/components/ui/switch";
import { FormAlert, TextField } from "@/components/forms/form-fields";
import { useActionForm } from "@/components/forms/use-action-form";
import { NativeSelect, fieldClass } from "@/components/dashboard/ui";
import { createStaffAction, setUserActiveAction, setUserRoleAction } from "@/server/actions/management";
import { createStaffSchema, type CreateStaffInput } from "@/lib/validation/admin";
import type { ActionResult } from "@/lib/action-result";
import { cn } from "@/lib/utils";

type AssignableRole = "SUPER_ADMIN" | "ADMIN" | "CUSTOMER";
const ROLE_LABEL: Record<AssignableRole, string> = { SUPER_ADMIN: "Super admin", ADMIN: "Admin", CUSTOMER: "Customer" };

function useResultHandler() {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const run = (fn: () => Promise<ActionResult>) =>
    startTransition(async () => {
      const result = await fn();
      if (result.ok) toast.success(result.message ?? "Updated");
      else toast.error(result.error);
      router.refresh();
    });
  return { pending, run };
}

/** Role change ends the user's sessions so new permissions apply at next sign-in (PRD §6). */
export function RoleSelect({ userId, role, name }: { userId: string; role: AssignableRole; name: string }) {
  const { pending, run } = useResultHandler();
  return (
    <select
      aria-label={`Role for ${name}`}
      value={role}
      disabled={pending}
      onChange={(e) => {
        const next = e.target.value as AssignableRole;
        if (!window.confirm(`Change ${name} to ${ROLE_LABEL[next]}? They will be signed out.`)) return;
        run(() => setUserRoleAction({ userId, role: next }));
      }}
      className={cn(fieldClass, "h-9 w-36 bg-background")}
    >
      {(Object.keys(ROLE_LABEL) as AssignableRole[]).map((r) => (
        <option key={r} value={r}>
          {ROLE_LABEL[r]}
        </option>
      ))}
    </select>
  );
}

export function ActiveSwitch({ userId, isActive, name }: { userId: string; isActive: boolean; name: string }) {
  const { pending, run } = useResultHandler();
  return (
    <Switch
      aria-label={`${name} account active`}
      checked={isActive}
      disabled={pending}
      onCheckedChange={(next) => run(() => setUserActiveAction({ userId, isActive: next }))}
    />
  );
}

export function CreateStaffForm() {
  const router = useRouter();
  const defaults: CreateStaffInput = { name: "", email: "", phone: "", password: "", role: "ADMIN" };
  const form = useForm<CreateStaffInput>({ resolver: zodResolver(createStaffSchema, undefined, { raw: true }), defaultValues: defaults });
  const { submit, pending, formError } = useActionForm(form, createStaffAction, {
    onSuccess: ({ message }) => {
      toast.success(message ?? "Created");
      form.reset(defaults);
      router.refresh();
    },
  });
  return (
    <form onSubmit={submit} noValidate className="space-y-4">
      <FormAlert message={formError} />
      <FieldGroup className="grid gap-4 sm:grid-cols-2">
        <TextField control={form.control} name="name" label="Full name" autoComplete="off" />
        <TextField control={form.control} name="email" label="Email" type="email" autoComplete="off" />
        <TextField control={form.control} name="phone" label="Mobile" type="tel" autoComplete="off" />
        <TextField control={form.control} name="password" label="Temporary password" type="password" autoComplete="new-password" />
      </FieldGroup>
      <NativeSelect label="Role" {...form.register("role")}>
        <option value="ADMIN">Admin</option>
        <option value="SUPER_ADMIN">Super admin</option>
      </NativeSelect>
      <Button type="submit" disabled={pending}>
        {pending && <Spinner />} Create staff account
      </Button>
      <p className="text-xs text-muted-foreground">Barber accounts are created from Barbers, together with their profile.</p>
    </form>
  );
}

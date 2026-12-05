"use client";

import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { FieldGroup } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { FormAlert, TextField } from "@/components/forms/form-fields";
import { useActionForm } from "@/components/forms/use-action-form";
import {
  changePasswordSchema,
  profileSchema,
  type ChangePasswordInput,
  type ProfileInput,
} from "@/lib/validation/auth";
import { changePasswordAction, updateProfileAction } from "@/server/actions/auth";

export function ProfileForm({ defaults, email }: { defaults: ProfileInput; email: string }) {
  const form = useForm<ProfileInput>({ resolver: zodResolver(profileSchema), defaultValues: defaults });
  const { submit, pending, formError } = useActionForm(form, updateProfileAction, {
    onSuccess: ({ message }) => {
      toast.success(message ?? "Saved");
      form.reset(form.getValues());
    },
  });

  return (
    <form onSubmit={submit} noValidate className="space-y-6">
      <FormAlert message={formError} />
      <FieldGroup>
        <TextField control={form.control} name="name" label="Full name" autoComplete="name" />
        <div className="space-y-2">
          <Label htmlFor="profile-email">Email</Label>
          <Input id="profile-email" value={email} disabled readOnly className="h-11 rounded-md px-3.5" />
          <p className="text-xs text-muted-foreground">Contact the shop to change the email on your account.</p>
        </div>
        <TextField control={form.control} name="phone" label="Mobile number" type="tel" autoComplete="tel" />
      </FieldGroup>
      <Button type="submit" disabled={pending || !form.formState.isDirty}>
        {pending && <Spinner />}
        Save changes
      </Button>
    </form>
  );
}

export function ChangePasswordForm() {
  const form = useForm<ChangePasswordInput>({
    resolver: zodResolver(changePasswordSchema),
    defaultValues: { currentPassword: "", newPassword: "", confirmPassword: "" },
  });
  const { submit, pending, formError } = useActionForm(form, changePasswordAction, {
    onSuccess: ({ message }) => {
      toast.success(message ?? "Password changed");
      form.reset();
    },
  });

  return (
    <form onSubmit={submit} noValidate className="space-y-6">
      <FormAlert message={formError} />
      <FieldGroup>
        <TextField control={form.control} name="currentPassword" label="Current password" type="password" autoComplete="current-password" />
        <TextField
          control={form.control}
          name="newPassword"
          label="New password"
          type="password"
          autoComplete="new-password"
          description="At least 8 characters, with a letter and a number."
        />
        <TextField control={form.control} name="confirmPassword" label="Confirm new password" type="password" autoComplete="new-password" />
      </FieldGroup>
      <Button type="submit" variant="outline" disabled={pending}>
        {pending && <Spinner />}
        Change password
      </Button>
    </form>
  );
}

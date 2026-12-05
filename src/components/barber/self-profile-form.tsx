"use client";

import { useRouter } from "next/navigation";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Field, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Spinner } from "@/components/ui/spinner";
import { Textarea } from "@/components/ui/textarea";
import { FormAlert, TextField } from "@/components/forms/form-fields";
import { useActionForm } from "@/components/forms/use-action-form";
import { updateOwnBarberProfileAction } from "@/server/actions/management";
import { barberSelfProfileSchema, type BarberSelfProfileInput } from "@/lib/validation/admin";

/** BAR-006: barbers edit their public bio, specialties and Instagram. */
export function SelfProfileForm({ defaults }: { defaults: BarberSelfProfileInput }) {
  const router = useRouter();
  const form = useForm<BarberSelfProfileInput>({
    resolver: zodResolver(barberSelfProfileSchema, undefined, { raw: true }),
    defaultValues: defaults,
  });
  const { submit, pending, formError } = useActionForm(form, updateOwnBarberProfileAction, {
    onSuccess: ({ message }) => {
      toast.success(message ?? "Saved");
      form.reset(form.getValues());
      router.refresh();
    },
  });
  return (
    <form onSubmit={submit} noValidate className="space-y-5">
      <FormAlert message={formError} />
      <FieldGroup>
        <Controller
          control={form.control}
          name="bio"
          render={({ field, fieldState }) => (
            <Field data-invalid={fieldState.invalid || undefined}>
              <FieldLabel htmlFor="self-bio">Bio</FieldLabel>
              <Textarea id="self-bio" rows={5} maxLength={1500} {...field} value={field.value ?? ""} />
              {fieldState.error && <FieldError errors={[fieldState.error]} />}
            </Field>
          )}
        />
        <TextField control={form.control} name="specialties" label="Specialties" description="Comma separated, e.g. Skin fade, Beard sculpt" />
        <TextField control={form.control} name="instagram" label="Instagram" description="Handle without @" />
      </FieldGroup>
      <Button type="submit" disabled={pending || !form.formState.isDirty}>
        {pending && <Spinner />} Save public profile
      </Button>
    </form>
  );
}

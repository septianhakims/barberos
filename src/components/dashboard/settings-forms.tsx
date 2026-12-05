"use client";

import { useRouter } from "next/navigation";
import { Controller, useFieldArray, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { FieldGroup } from "@/components/ui/field";
import { Spinner } from "@/components/ui/spinner";
import { Switch } from "@/components/ui/switch";
import { FormAlert, TextField } from "@/components/forms/form-fields";
import { useActionForm } from "@/components/forms/use-action-form";
import { fieldClass } from "@/components/dashboard/ui";
import { updateHoursAction, updateSettingsAction } from "@/server/actions/management";
import {
  businessSettingsSchema,
  operatingHoursSchema,
  type BusinessSettingsInput,
  type OperatingHoursInput,
} from "@/lib/validation/admin";
import { cn } from "@/lib/utils";

const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const WEEK_ORDER = [1, 2, 3, 4, 5, 6, 0];

/** PRD §4.11: shop identity, contact and booking rules. */
export function BusinessSettingsForm({ defaults }: { defaults: BusinessSettingsInput }) {
  const router = useRouter();
  const form = useForm<BusinessSettingsInput>({
    resolver: zodResolver(businessSettingsSchema, undefined, { raw: true }),
    defaultValues: defaults,
  });
  const { submit, pending, formError } = useActionForm(form, updateSettingsAction, {
    onSuccess: ({ message }) => {
      toast.success(message ?? "Saved");
      form.reset(form.getValues());
      router.refresh();
    },
  });
  const c = form.control;

  return (
    <form onSubmit={submit} noValidate className="space-y-8">
      <FormAlert message={formError} />
      <fieldset className="space-y-4">
        <legend className="mb-4 text-sm font-medium">Shop</legend>
        <FieldGroup className="grid gap-4 sm:grid-cols-2">
          <TextField control={c} name="shopName" label="Shop name" />
          <TextField control={c} name="tagline" label="Tagline" />
          <TextField control={c} name="phone" label="Phone" type="tel" />
          <TextField control={c} name="whatsapp" label="WhatsApp" type="tel" description="Used for the booking help link." />
          <TextField control={c} name="email" label="Email" type="email" />
          <TextField control={c} name="instagram" label="Instagram" description="Handle without @" />
          <TextField control={c} name="address" label="Address" className="sm:col-span-2" />
          <TextField control={c} name="city" label="City" />
          <TextField control={c} name="mapsUrl" label="Google Maps link" type="url" />
        </FieldGroup>
      </fieldset>

      <fieldset className="space-y-4">
        <legend className="mb-4 text-sm font-medium">Booking rules</legend>
        <FieldGroup className="grid gap-4 sm:grid-cols-3">
          <TextField control={c} name="bookingHorizonDays" label="Book ahead (days)" type="number" min={1} max={90} />
          <TextField control={c} name="minNoticeMinutes" label="Minimum notice (min)" type="number" min={0} step={15} />
          <TextField control={c} name="slotIntervalMinutes" label="Slot interval (min)" type="number" description="5, 10, 15, 20, 30 or 60" />
          <TextField control={c} name="cancellationCutoffMinutes" label="Cancel / reschedule cutoff (min)" type="number" min={0} step={15} />
          <TextField control={c} name="noShowGraceMinutes" label="No-show grace (min)" type="number" min={0} step={5} />
        </FieldGroup>
        <Controller
          control={c}
          name="autoConfirm"
          render={({ field }) => (
            <label htmlFor="set-autoconfirm" className="flex max-w-xl items-center justify-between gap-4 rounded-md border border-border p-3">
              <span>
                <span className="block text-sm">Auto-confirm online bookings</span>
                <span className="block text-xs text-muted-foreground">Off: new bookings wait as Pending until staff confirm them.</span>
              </span>
              <Switch id="set-autoconfirm" checked={field.value} onCheckedChange={field.onChange} />
            </label>
          )}
        />
      </fieldset>

      <Button type="submit" disabled={pending || !form.formState.isDirty}>
        {pending && <Spinner />} Save settings
      </Button>
    </form>
  );
}

/** Shop opening hours; barbers' shifts are clipped to these by the availability engine. */
export function OperatingHoursForm({ defaults }: { defaults: OperatingHoursInput }) {
  const router = useRouter();
  const form = useForm<OperatingHoursInput>({
    resolver: zodResolver(operatingHoursSchema, undefined, { raw: true }),
    defaultValues: defaults,
  });
  const { fields } = useFieldArray({ control: form.control, name: "days" });
  const { submit, pending, formError } = useActionForm(form, updateHoursAction, {
    onSuccess: ({ message }) => {
      toast.success(message ?? "Saved");
      form.reset(form.getValues());
      router.refresh();
    },
  });
  const rows = WEEK_ORDER.map((dow) => ({ index: fields.findIndex((f) => f.dayOfWeek === dow), dow }));

  return (
    <form onSubmit={submit} noValidate className="space-y-4">
      <FormAlert message={formError} />
      <ul className="divide-y divide-border rounded-md border border-border">
        {rows.map(({ index, dow }) => (
          <li key={dow} className="flex flex-wrap items-center gap-4 px-4 py-3">
            <Controller
              control={form.control}
              name={`days.${index}.isClosed`}
              render={({ field }) => (
                <label htmlFor={`hours-${dow}`} className="flex w-36 items-center gap-3 text-sm">
                  <Switch id={`hours-${dow}`} checked={!field.value} onCheckedChange={(open) => field.onChange(!open)} />
                  {DAYS[dow]}
                </label>
              )}
            />
            <Controller
              control={form.control}
              name={`days.${index}.isClosed`}
              render={({ field: closed }) =>
                closed.value ? (
                  <span className="text-sm text-muted-foreground">Closed</span>
                ) : (
                  <div className="flex items-center gap-2 text-sm">
                    <TimeInput control={form.control} name={`days.${index}.open`} label={`${DAYS[dow]} opens`} />
                    <span className="text-muted-foreground">to</span>
                    <TimeInput control={form.control} name={`days.${index}.close`} label={`${DAYS[dow]} closes`} />
                  </div>
                )
              }
            />
          </li>
        ))}
      </ul>
      <Button type="submit" disabled={pending || !form.formState.isDirty}>
        {pending && <Spinner />} Save opening hours
      </Button>
    </form>
  );
}

function TimeInput({
  control,
  name,
  label,
}: {
  control: ReturnType<typeof useForm<OperatingHoursInput>>["control"];
  name: `days.${number}.open` | `days.${number}.close`;
  label: string;
}) {
  return (
    <Controller
      control={control}
      name={name}
      render={({ field, fieldState }) => (
        <span className="flex flex-col">
          <input
            type="time"
            step={300}
            aria-label={label}
            aria-invalid={fieldState.invalid || undefined}
            {...field}
            className={cn(fieldClass, "w-28 bg-background font-mono", fieldState.invalid && "border-destructive")}
          />
          {fieldState.error && <span className="mt-1 text-xs text-destructive">{fieldState.error.message}</span>}
        </span>
      )}
    />
  );
}

"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Controller, useFieldArray, useForm } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Field, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Spinner } from "@/components/ui/spinner";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { FormAlert, TextField } from "@/components/forms/form-fields";
import { useActionForm } from "@/components/forms/use-action-form";
import { fieldClass } from "@/components/dashboard/ui";
import {
  addBreakAction,
  addTimeOffAction,
  createBarberAction,
  deleteBreakAction,
  deleteTimeOffAction,
  saveScheduleAction,
  setBarberActiveAction,
  updateBarberAction,
} from "@/server/actions/management";
import {
  barberProfileSchema,
  breakSchema,
  createBarberSchema,
  timeOffSchema,
  weeklyScheduleSchema,
  type BarberProfileInput,
  type BreakInput,
  type CreateBarberInput,
  type TimeOffInput,
  type WeeklyScheduleInput,
} from "@/lib/validation/admin";
import type { ActionResult } from "@/lib/action-result";
import { cn } from "@/lib/utils";

const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
/** Monday-first display order of dayOfWeek values. */
const WEEK_ORDER = [1, 2, 3, 4, 5, 6, 0];

/** Edit mode shares the create form's shape; login fields are not edited here. */
const editBarberSchema = barberProfileSchema.extend({ email: z.string(), password: z.string() });

type ServiceOption = { id: string; name: string; isActive: boolean };

function refreshAfter(router: ReturnType<typeof useRouter>) {
  return ({ message }: { message?: string }) => {
    toast.success(message ?? "Saved");
    router.refresh();
  };
}

// ───────────────────────────── Profile ─────────────────────────────

/** BAR-001 / BAR-003: create or edit a barber profile and the services they perform. */
export function BarberProfileForm({
  barberId,
  defaults,
  services,
}: {
  barberId?: string;
  defaults: BarberProfileInput & { email?: string };
  services: ServiceOption[];
}) {
  const router = useRouter();
  const creating = !barberId;
  const form = useForm<CreateBarberInput>({
    resolver: zodResolver(creating ? createBarberSchema : editBarberSchema, undefined, { raw: true }),
    defaultValues: { email: "", password: "", ...defaults } as CreateBarberInput,
  });
  const action = (values: CreateBarberInput): Promise<ActionResult> =>
    creating ? createBarberAction(values) : updateBarberAction(barberId, values);
  const { submit, pending, formError } = useActionForm(form, action, { onSuccess: refreshAfter(router) });

  return (
    <form onSubmit={submit} noValidate className="space-y-6">
      <FormAlert message={formError} />
      <FieldGroup className="grid gap-4 sm:grid-cols-2">
        <TextField control={form.control} name="name" label="Full name" />
        <TextField control={form.control} name="phone" label="Mobile number" type="tel" />
        {creating ? (
          <>
            <TextField control={form.control} name="email" label="Login email" type="email" />
            <TextField
              control={form.control}
              name="password"
              label="Temporary password"
              type="password"
              autoComplete="new-password"
              description="Share it privately; they can change it from their profile."
            />
          </>
        ) : (
          <div className="space-y-2 sm:col-span-2">
            <p className="text-sm">Login email</p>
            <p className="text-sm text-muted-foreground">{defaults.email}</p>
          </div>
        )}
        <TextField control={form.control} name="title" label="Title" placeholder="Senior Barber" />
        <TextField control={form.control} name="yearsExperience" label="Years of experience" type="number" min={0} />
        <TextField control={form.control} name="instagram" label="Instagram handle" placeholder="barberos.id" />
        <TextField control={form.control} name="sortOrder" label="Display order" type="number" min={0} />
        <TextField
          control={form.control}
          name="photoUrl"
          label="Photo URL"
          className="sm:col-span-2"
          description="An https:// image link (Unsplash is allowed by the image config)."
        />
        <TextField
          control={form.control}
          name="specialties"
          label="Specialties"
          className="sm:col-span-2"
          description="Comma separated, e.g. Skin fade, Beard sculpting"
        />
        <Controller
          control={form.control}
          name="bio"
          render={({ field }) => (
            <Field className="sm:col-span-2">
              <FieldLabel htmlFor="barber-bio">Bio</FieldLabel>
              <Textarea id="barber-bio" rows={4} maxLength={1500} {...field} value={field.value ?? ""} />
            </Field>
          )}
        />
      </FieldGroup>

      <Controller
        control={form.control}
        name="serviceIds"
        render={({ field, fieldState }) => (
          <Field data-invalid={fieldState.invalid || undefined}>
            <FieldLabel>Services offered</FieldLabel>
            <ul className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
              {services.map((s) => {
                const checked = field.value.includes(s.id);
                return (
                  <li key={s.id}>
                    <label
                      htmlFor={`bs-${s.id}`}
                      className={cn("flex cursor-pointer items-center gap-3 rounded-md border p-2.5 text-sm", checked ? "border-primary/60" : "border-border")}
                    >
                      <Checkbox
                        id={`bs-${s.id}`}
                        checked={checked}
                        onCheckedChange={(v) => field.onChange(v === true ? [...field.value, s.id] : field.value.filter((x) => x !== s.id))}
                      />
                      <span className={s.isActive ? undefined : "text-muted-foreground"}>
                        {s.name}
                        {!s.isActive && " (inactive)"}
                      </span>
                    </label>
                  </li>
                );
              })}
            </ul>
            {fieldState.error && <FieldError errors={[fieldState.error]} />}
          </Field>
        )}
      />

      <Button type="submit" disabled={pending}>
        {pending && <Spinner />} {creating ? "Create barber" : "Save profile"}
      </Button>
    </form>
  );
}

export function BarberActiveToggle({ barberId, isActive }: { barberId: string; isActive: boolean }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  return (
    <label htmlFor="barber-active" className="flex items-center gap-3 text-sm">
      <Switch
        id="barber-active"
        checked={isActive}
        disabled={pending}
        onCheckedChange={(next) =>
          startTransition(async () => {
            const result = await setBarberActiveAction({ barberId, isActive: next });
            if (result.ok) toast.success(result.message ?? "Updated");
            else toast.error(result.error);
            router.refresh();
          })
        }
      />
      {isActive ? "Bookable" : "Inactive — hidden from booking"}
    </label>
  );
}

// ───────────────────────────── Weekly schedule ─────────────────────────────

/** BAR-004 / TC-007: weekly shifts. Availability reads these live, so changes apply immediately. */
export function WeeklyScheduleForm({ defaults }: { defaults: WeeklyScheduleInput }) {
  const router = useRouter();
  const form = useForm<WeeklyScheduleInput>({
    resolver: zodResolver(weeklyScheduleSchema, undefined, { raw: true }),
    defaultValues: defaults,
  });
  const { fields } = useFieldArray({ control: form.control, name: "days" });
  const { submit, pending, formError } = useActionForm(form, saveScheduleAction, {
    onSuccess: (r) => {
      refreshAfter(router)(r);
      form.reset(form.getValues());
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
              name={`days.${index}.isActive`}
              render={({ field }) => (
                <label htmlFor={`day-${dow}`} className="flex w-36 items-center gap-3 text-sm">
                  <Switch id={`day-${dow}`} checked={field.value} onCheckedChange={field.onChange} />
                  {DAYS[dow]}
                </label>
              )}
            />
            <Controller
              control={form.control}
              name={`days.${index}.isActive`}
              render={({ field: active }) =>
                active.value ? (
                  <div className="flex items-center gap-2 text-sm">
                    <TimeInput control={form.control} name={`days.${index}.start`} label={`${DAYS[dow]} start`} />
                    <span className="text-muted-foreground">to</span>
                    <TimeInput control={form.control} name={`days.${index}.end`} label={`${DAYS[dow]} end`} />
                  </div>
                ) : (
                  <span className="text-sm text-muted-foreground">Day off</span>
                )
              }
            />
          </li>
        ))}
      </ul>
      <Button type="submit" disabled={pending || !form.formState.isDirty}>
        {pending && <Spinner />} Save weekly schedule
      </Button>
    </form>
  );
}

function TimeInput({
  control,
  name,
  label,
}: {
  control: ReturnType<typeof useForm<WeeklyScheduleInput>>["control"];
  name: `days.${number}.start` | `days.${number}.end`;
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

// ───────────────────────────── Breaks ─────────────────────────────

export function BreakList({
  barberId,
  breaks,
}: {
  barberId: string;
  breaks: { id: string; dayLabel: string; time: string; label: string }[];
}) {
  const router = useRouter();
  const form = useForm<BreakInput>({
    resolver: zodResolver(breakSchema, undefined, { raw: true }),
    defaultValues: { barberId, dayOfWeek: "all", start: "13:00", end: "14:00", label: "Lunch" },
  });
  const { submit, pending, formError } = useActionForm(form, addBreakAction, { onSuccess: refreshAfter(router) });

  return (
    <div className="space-y-4">
      <RemovableList
        items={breaks.map((b) => ({ id: b.id, primary: `${b.label} · ${b.time}`, secondary: b.dayLabel }))}
        empty="No breaks."
        onRemove={deleteBreakAction}
      />
      <form onSubmit={submit} noValidate className="flex flex-wrap items-end gap-3">
        <Controller
          control={form.control}
          name="dayOfWeek"
          render={({ field }) => (
            <label className="flex flex-col gap-1.5 text-xs text-muted-foreground">
              Day
              <select {...field} className={cn(fieldClass, "bg-background text-foreground")}>
                <option value="all">Every working day</option>
                {WEEK_ORDER.map((d) => (
                  <option key={d} value={String(d)}>
                    {DAYS[d]}
                  </option>
                ))}
              </select>
            </label>
          )}
        />
        <SmallInput control={form.control} name="start" label="From" type="time" />
        <SmallInput control={form.control} name="end" label="To" type="time" />
        <SmallInput control={form.control} name="label" label="Label" />
        <Button type="submit" variant="outline" disabled={pending}>
          {pending && <Spinner />} Add break
        </Button>
        <FormAlert message={formError} />
      </form>
    </div>
  );
}

// ───────────────────────────── Time off ─────────────────────────────

export function TimeOffList({
  barberId,
  items,
  today,
}: {
  barberId: string;
  items: { id: string; range: string; reason: string | null }[];
  today: string;
}) {
  const router = useRouter();
  const form = useForm<TimeOffInput>({
    resolver: zodResolver(timeOffSchema, undefined, { raw: true }),
    defaultValues: { barberId, startDate: today, startTime: "00:00", endDate: today, endTime: "23:59", reason: "" },
  });
  const { submit, pending, formError } = useActionForm(form, addTimeOffAction, {
    onSuccess: (r) => {
      toast.success(r.message ?? "Saved", { duration: 8000 });
      router.refresh();
    },
  });

  return (
    <div className="space-y-4">
      <RemovableList
        items={items.map((t) => ({ id: t.id, primary: t.range, secondary: t.reason ?? "Time off" }))}
        empty="No upcoming time off."
        onRemove={deleteTimeOffAction}
      />
      <form onSubmit={submit} noValidate className="flex flex-wrap items-end gap-3">
        <SmallInput control={form.control} name="startDate" label="From date" type="date" />
        <SmallInput control={form.control} name="startTime" label="time" type="time" />
        <SmallInput control={form.control} name="endDate" label="To date" type="date" />
        <SmallInput control={form.control} name="endTime" label="time" type="time" />
        <SmallInput control={form.control} name="reason" label="Reason (optional)" />
        <Button type="submit" variant="outline" disabled={pending}>
          {pending && <Spinner />} Add time off
        </Button>
        <FormAlert message={formError} />
      </form>
    </div>
  );
}

// ───────────────────────────── Helpers ─────────────────────────────

function SmallInput<T extends BreakInput | TimeOffInput>({
  control,
  name,
  label,
  type = "text",
}: {
  control: ReturnType<typeof useForm<T>>["control"];
  name: Parameters<ReturnType<typeof useForm<T>>["register"]>[0];
  label: string;
  type?: string;
}) {
  return (
    <Controller
      control={control}
      name={name}
      render={({ field, fieldState }) => (
        <label className="flex flex-col gap-1.5 text-xs text-muted-foreground">
          {label}
          <input
            type={type}
            {...field}
            value={(field.value as string | null | undefined) ?? ""}
            aria-invalid={fieldState.invalid || undefined}
            className={cn(fieldClass, "bg-background text-foreground", type === "text" ? "w-40" : "w-auto", fieldState.invalid && "border-destructive")}
          />
          {fieldState.error && <span className="text-destructive">{fieldState.error.message}</span>}
        </label>
      )}
    />
  );
}

function RemovableList({
  items,
  empty,
  onRemove,
}: {
  items: { id: string; primary: string; secondary: string }[];
  empty: string;
  onRemove: (id: string) => Promise<ActionResult>;
}) {
  const router = useRouter();
  const [pendingId, setPendingId] = useState<string | null>(null);
  const [, startTransition] = useTransition();
  if (items.length === 0) return <p className="text-sm text-muted-foreground">{empty}</p>;
  return (
    <ul className="divide-y divide-border rounded-md border border-border">
      {items.map((item) => (
        <li key={item.id} className="flex items-center justify-between gap-3 px-4 py-2.5 text-sm">
          <span>
            {item.primary}
            <span className="ml-2 text-muted-foreground">{item.secondary}</span>
          </span>
          <Button
            variant="ghost"
            size="icon"
            aria-label={`Remove ${item.primary}`}
            disabled={pendingId === item.id}
            onClick={() => {
              setPendingId(item.id);
              startTransition(async () => {
                const result = await onRemove(item.id);
                setPendingId(null);
                if (result.ok) toast.success(result.message ?? "Removed");
                else toast.error(result.error);
                router.refresh();
              });
            }}
          >
            {pendingId === item.id ? <Spinner /> : <Trash2 />}
          </Button>
        </li>
      ))}
    </ul>
  );
}

"use client";

import { useEffect, useMemo, useState } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Field, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Spinner } from "@/components/ui/spinner";
import { Textarea } from "@/components/ui/textarea";
import { FormAlert, TextField } from "@/components/forms/form-fields";
import { useActionForm } from "@/components/forms/use-action-form";
import { fieldClass } from "@/components/dashboard/ui";
import { createWalkInAction, staffSlotsAction } from "@/server/actions/management";
import { walkInSchema, type WalkInInput } from "@/lib/validation/admin";
import { ANY_BARBER } from "@/lib/validation/booking";
import { formatDuration, formatRupiah } from "@/lib/format";
import { cn } from "@/lib/utils";

type Option = {
  barbers: { id: string; slug: string; name: string; serviceSlugs: string[] }[];
  services: { slug: string; name: string; durationMinutes: number; price: number }[];
};

/**
 * Walk-in / phone booking by staff (PRD §13). Uses the same availability engine
 * and overlap constraint as online booking, without the minimum notice.
 */
export function WalkInForm({ options, today }: { options: Option; today: string }) {
  const form = useForm<WalkInInput>({
    resolver: zodResolver(walkInSchema, undefined, { raw: true }),
    defaultValues: {
      customerMode: "guest",
      customerEmail: "",
      guestName: "",
      guestPhone: "",
      services: [],
      barber: ANY_BARBER,
      date: today,
      time: "",
      notes: "",
      source: "WALK_IN",
    },
  });
  const { submit, pending, formError } = useActionForm(form, createWalkInAction);
  const [mode, services, barber, date, time] = useWatch({
    control: form.control,
    name: ["customerMode", "services", "barber", "date", "time"],
  });

  const chosen = options.services.filter((s) => services.includes(s.slug));
  const duration = chosen.reduce((n, s) => n + s.durationMinutes, 0);
  const price = chosen.reduce((n, s) => n + s.price, 0);
  const barberOptions = useMemo(
    () => options.barbers.filter((b) => services.every((s) => b.serviceSlugs.includes(s))),
    [options.barbers, services],
  );

  const [slots, setSlots] = useState<{ key: string; times: string[]; message?: string } | null>(null);
  const slotKey = `${services.join(",")}|${barber}|${date}`;

  useEffect(() => {
    if (services.length === 0 || !date) return;
    let cancelled = false;
    staffSlotsAction({ services, barber, date }).then((result) => {
      if (cancelled) return;
      setSlots(
        result.ok
          ? { key: slotKey, times: result.data.times, message: result.message }
          : { key: slotKey, times: [], message: result.error },
      );
    }, () => !cancelled && setSlots({ key: slotKey, times: [], message: "Couldn't load times. Check your connection." }));
    return () => {
      cancelled = true;
    };
    // slotKey captures services/barber/date.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [slotKey]);

  // Loading is derived: the fetched slots belong to an older selection.
  const loadingSlots = slots?.key !== slotKey;
  const times = useMemo(() => (slots?.key === slotKey ? slots.times : []), [slots, slotKey]);
  useEffect(() => {
    if (time && !times.includes(time)) form.setValue("time", "");
  }, [times, time, form]);

  return (
    <form onSubmit={submit} noValidate className="grid grid-cols-1 gap-8 lg:grid-cols-[1fr_20rem]">
      <div className="space-y-8">
        <FormAlert message={formError} />

        <section className="space-y-4">
          <h2 className="text-sm font-medium">Customer</h2>
          <Controller
            control={form.control}
            name="customerMode"
            render={({ field }) => (
              <div className="inline-flex rounded-md border border-border p-1" role="radiogroup" aria-label="Customer type">
                {(
                  [
                    ["guest", "Guest (no account)"],
                    ["account", "Existing customer"],
                  ] as const
                ).map(([value, label]) => (
                  <button
                    key={value}
                    type="button"
                    role="radio"
                    aria-checked={field.value === value}
                    onClick={() => field.onChange(value)}
                    className={cn(
                      "rounded px-3 py-1.5 text-sm",
                      field.value === value ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground",
                    )}
                  >
                    {label}
                  </button>
                ))}
              </div>
            )}
          />
          <FieldGroup className="grid gap-4 sm:grid-cols-2">
            {mode === "account" ? (
              <TextField control={form.control} name="customerEmail" label="Customer email" type="email" className="sm:col-span-2" />
            ) : (
              <>
                <TextField control={form.control} name="guestName" label="Guest name" />
                <TextField control={form.control} name="guestPhone" label="Mobile (optional)" type="tel" />
              </>
            )}
          </FieldGroup>
        </section>

        <Controller
          control={form.control}
          name="services"
          render={({ field, fieldState }) => (
            <Field data-invalid={fieldState.invalid || undefined}>
              <FieldLabel>Services</FieldLabel>
              <ul className="grid gap-2 sm:grid-cols-2">
                {options.services.map((s) => {
                  const checked = field.value.includes(s.slug);
                  return (
                    <li key={s.slug}>
                      <label
                        htmlFor={`wi-${s.slug}`}
                        className={cn(
                          "flex cursor-pointer items-center gap-3 rounded-md border p-3 text-sm",
                          checked ? "border-primary bg-primary/5" : "border-border",
                        )}
                      >
                        <Checkbox
                          id={`wi-${s.slug}`}
                          checked={checked}
                          onCheckedChange={(v) =>
                            field.onChange(v === true ? [...field.value, s.slug] : field.value.filter((x) => x !== s.slug))
                          }
                        />
                        <span className="flex-1">{s.name}</span>
                        <span className="text-xs text-muted-foreground">
                          {formatDuration(s.durationMinutes)} · {formatRupiah(s.price)}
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

        <div className="grid gap-4 sm:grid-cols-3">
          <Controller
            control={form.control}
            name="barber"
            render={({ field }) => (
              <Field>
                <FieldLabel htmlFor="wi-barber">Barber</FieldLabel>
                <select id="wi-barber" {...field} className={cn(fieldClass, "h-11 bg-background")}>
                  <option value={ANY_BARBER}>Any available</option>
                  {barberOptions.map((b) => (
                    <option key={b.slug} value={b.slug}>
                      {b.name}
                    </option>
                  ))}
                </select>
              </Field>
            )}
          />
          <TextField control={form.control} name="date" label="Date" type="date" min={today} />
          <Controller
            control={form.control}
            name="source"
            render={({ field }) => (
              <Field>
                <FieldLabel htmlFor="wi-source">Type</FieldLabel>
                <select id="wi-source" {...field} className={cn(fieldClass, "h-11 bg-background")}>
                  <option value="WALK_IN">Walk-in</option>
                  <option value="STAFF">Phone / in-person booking</option>
                </select>
              </Field>
            )}
          />
        </div>

        <Controller
          control={form.control}
          name="time"
          render={({ field, fieldState }) => (
            <Field data-invalid={fieldState.invalid || undefined}>
              <FieldLabel>Start time</FieldLabel>
              {services.length === 0 ? (
                <p className="text-sm text-muted-foreground">Choose services to see free times.</p>
              ) : loadingSlots ? (
                <p className="flex items-center gap-2 text-sm text-muted-foreground">
                  <Spinner /> Checking availability…
                </p>
              ) : times.length === 0 ? (
                <p className="text-sm text-muted-foreground">{slots?.message ?? "No free times on this date."}</p>
              ) : (
                <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Start time">
                  {times.map((t) => (
                    <button
                      key={t}
                      type="button"
                      role="radio"
                      aria-checked={field.value === t}
                      onClick={() => field.onChange(t)}
                      className={cn(
                        "rounded-md border px-3 py-1.5 font-mono text-sm tabular-nums",
                        field.value === t ? "border-primary bg-primary text-primary-foreground" : "border-border hover:border-primary/50",
                      )}
                    >
                      {t}
                    </button>
                  ))}
                </div>
              )}
              {fieldState.error && <FieldError errors={[fieldState.error]} />}
            </Field>
          )}
        />

        <Controller
          control={form.control}
          name="notes"
          render={({ field }) => (
            <Field>
              <FieldLabel htmlFor="wi-notes">Notes (optional)</FieldLabel>
              <Textarea id="wi-notes" rows={2} maxLength={500} {...field} />
            </Field>
          )}
        />
      </div>

      <aside className="h-fit space-y-4 rounded-lg border border-border bg-card p-5 lg:sticky lg:top-24">
        <p className="text-sm text-muted-foreground">Summary</p>
        <p className="text-sm">{chosen.length ? chosen.map((s) => s.name).join(" + ") : "No services yet"}</p>
        <p className="text-sm text-muted-foreground">
          {duration ? formatDuration(duration) : "—"} · {time || "no time"} · {date}
        </p>
        <p className="font-display text-3xl tabular-nums">{formatRupiah(price)}</p>
        <Button type="submit" className="w-full" disabled={pending}>
          {pending && <Spinner />} Create booking
        </Button>
        <p className="text-xs text-muted-foreground">Staff bookings are confirmed immediately. Payment is recorded at the counter.</p>
      </aside>
    </form>
  );
}

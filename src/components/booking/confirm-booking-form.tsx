"use client";

import { useForm, Controller } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { CalendarCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Field, FieldDescription, FieldError, FieldLabel } from "@/components/ui/field";
import { Spinner } from "@/components/ui/spinner";
import { Textarea } from "@/components/ui/textarea";
import { FormAlert } from "@/components/forms/form-fields";
import { useActionForm } from "@/components/forms/use-action-form";
import { createBookingAction } from "@/server/actions/booking";
import { bookingNotesSchema, type BookingNotesInput } from "@/lib/validation/booking";

type Props = {
  services: string[];
  barber: string;
  date: string;
  time: string;
};

/** Final step (BK-007): optional note + confirm. The server re-checks the slot before saving. */
export function ConfirmBookingForm({ services, barber, date, time }: Props) {
  const form = useForm<BookingNotesInput>({
    resolver: zodResolver(bookingNotesSchema),
    defaultValues: { notes: "" },
  });
  const { submit, pending, formError } = useActionForm(form, (values) =>
    createBookingAction({ services, barber, date, time, notes: values.notes }),
  );

  return (
    <form onSubmit={submit} noValidate className="space-y-5">
      <FormAlert message={formError} />
      <Controller
        control={form.control}
        name="notes"
        render={({ field, fieldState }) => (
          <Field data-invalid={fieldState.invalid || undefined}>
            <FieldLabel htmlFor="booking-notes">Note for your barber (optional)</FieldLabel>
            <Textarea
              {...field}
              id="booking-notes"
              rows={3}
              maxLength={500}
              placeholder="e.g. Keep the length on top, skin fade on the sides."
              aria-invalid={fieldState.invalid || undefined}
              aria-describedby={fieldState.error ? "booking-notes-err" : "booking-notes-desc"}
            />
            {fieldState.error ? (
              <FieldError id="booking-notes-err" errors={[fieldState.error]} />
            ) : (
              <FieldDescription id="booking-notes-desc">Your barber sees this before the appointment.</FieldDescription>
            )}
          </Field>
        )}
      />
      <Button type="submit" size="lg" className="w-full" disabled={pending}>
        {pending ? <Spinner /> : <CalendarCheck />}
        {pending ? "Reserving your chair…" : "Confirm booking"}
      </Button>
    </form>
  );
}

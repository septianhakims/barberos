import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { BookingSummary } from "@/components/booking/booking-summary";
import { DateStrip, SlotGrid } from "@/components/booking/slot-picker";
import { ConfirmRescheduleButton } from "@/components/account/booking-actions";
import { requireRole } from "@/server/auth/guards";
import { getOwnAppointment } from "@/server/queries/customer";
import { bookableDates, getAvailability, getBookingSettings } from "@/server/services/availability";
import { isCustomerEditable } from "@/server/services/booking";
import { formatInShopTz, formatShopDateLabel } from "@/lib/format";
import { toShopDate, type ShopDate } from "@/lib/time";
import { shopDateSchema, timeSchema } from "@/lib/validation/booking";

export const metadata: Metadata = { title: "Reschedule", robots: { index: false } };

/** BK-010: pick a new time with the same barber and services; the current slot doesn't block itself. */
export default async function ReschedulePage({
  params,
  searchParams,
}: PageProps<"/account/appointments/[reference]/reschedule">) {
  const user = await requireRole(["CUSTOMER"]);
  const [{ reference }, sp] = await Promise.all([params, searchParams]);
  const a = await getOwnAppointment(user.id, decodeURIComponent(reference).toUpperCase());
  if (!a) notFound();

  const settings = await getBookingSettings();
  const detailHref = `/account/appointments/${a.reference}`;
  if (!isCustomerEditable(a, settings.cancellationCutoffMinutes)) redirect(detailHref);

  const dates = bookableDates(settings);
  const availability = await getAvailability({
    barberIds: [a.barberId],
    durationMinutes: a.totalDuration,
    dates,
    excludeAppointmentId: a.id,
    settings,
  });

  const currentStart = a.startAt.getTime();
  const today = toShopDate(new Date());
  const qDate = shopDateSchema.safeParse(sp.date);
  const qTime = timeSchema.safeParse(sp.time);
  const date: ShopDate = qDate.success && dates.includes(qDate.data) ? qDate.data : toShopDate(a.startAt);
  // Hide the booking's own current time: picking it would change nothing.
  const slots = (availability.get(date) ?? []).filter((s) => s.startAt.getTime() !== currentStart);
  const selected = qTime.success ? slots.find((s) => s.time === qTime.data) ?? null : null;
  const hrefFor = (d: ShopDate, t?: string) =>
    `/account/appointments/${a.reference}/reschedule?date=${d}${t ? `&time=${t}` : ""}`;

  return (
    <div className="space-y-8">
      <Link href={detailHref} className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" /> Back to {a.reference}
      </Link>
      <header>
        <h2 className="font-display text-3xl sm:text-4xl">Reschedule with {a.barber.user.name}</h2>
        <p className="mt-2 text-muted-foreground">
          Currently {formatInShopTz(a.startAt, "EEEE d MMMM, HH:mm")} WIB. Pick a new time — your services and price stay
          the same.
        </p>
      </header>

      <div className="grid grid-cols-1 gap-10 lg:grid-cols-[1fr_20rem]">
        <div className="min-w-0 space-y-8">
          <DateStrip
            dates={dates.map((d) => ({
              date: d,
              slotCount: (availability.get(d) ?? []).filter((s) => s.startAt.getTime() !== currentStart).length,
            }))}
            selected={date}
            today={today}
            hrefFor={(d) => hrefFor(d)}
          />
          <div>
            <h3 className="mb-5 font-display text-2xl">{formatShopDateLabel(date, today, "EEEE, d MMMM")}</h3>
            <SlotGrid
              animationKey={date}
              slots={slots}
              selected={selected?.time ?? null}
              hrefFor={(t) => hrefFor(date, t)}
              emptyMessage="No other openings on this day. Try another date."
            />
          </div>
        </div>

        <BookingSummary
          className="h-fit lg:sticky lg:top-28"
          services={a.items.map((i) => ({ name: i.serviceName, durationMinutes: i.durationMinutes, price: i.price }))}
          totalDuration={a.totalDuration}
          totalPrice={a.totalPrice}
          barberName={a.barber.user.name}
          date={selected ? formatShopDateLabel(date, today, "EEE, d MMM yyyy") : null}
          time={selected?.time ?? null}
        >
          {selected ? (
            <ConfirmRescheduleButton reference={a.reference} date={date} time={selected.time} />
          ) : (
            <p className="text-center text-sm text-muted-foreground">Choose a new time to continue.</p>
          )}
        </BookingSummary>
      </div>
    </div>
  );
}

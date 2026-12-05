import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { BookingSteps } from "@/components/booking/booking-steps";
import { BookingHeading } from "@/components/booking/booking-heading";
import { BookingSummary } from "@/components/booking/booking-summary";
import { DateStrip, SlotGrid } from "@/components/booking/slot-picker";
import {
  bookableDates,
  getAvailability,
  getBookingSettings,
  getEligibleBarbers,
  resolveServices,
} from "@/server/services/availability";
import { formatShopDateLabel } from "@/lib/format";
import { toShopDate } from "@/lib/time";
import { ANY_BARBER, bookingHref, parseBookingQuery } from "@/lib/validation/booking";

export const metadata: Metadata = { title: "Choose a time" };

/** Step 3 — BK-004 / BK-005: only times that fit the full service duration are offered. */
export default async function BookingSchedulePage({ searchParams }: PageProps<"/booking/schedule">) {
  const q = parseBookingQuery(await searchParams);
  const resolved = await resolveServices(q.services);
  if (!resolved) redirect(bookingHref("service", { barber: q.barber }));
  if (!q.barber) redirect(bookingHref("barber", { services: q.services }));

  const settings = await getBookingSettings();
  const eligible = await getEligibleBarbers(resolved.services.map((s) => s.id));
  const isAny = q.barber === ANY_BARBER;
  const candidates = isAny ? eligible : eligible.filter((b) => b.slug === q.barber);
  if (candidates.length === 0) redirect(bookingHref("barber", { services: q.services }));

  const dates = bookableDates(settings);
  const availability = await getAvailability({
    barberIds: candidates.map((b) => b.id),
    durationMinutes: resolved.totalDuration,
    dates,
    settings,
  });

  const today = toShopDate(new Date());
  const firstOpen = dates.find((d) => (availability.get(d)?.length ?? 0) > 0);
  const date = q.date && dates.includes(q.date) ? q.date : (firstOpen ?? dates[0]);
  const slots = availability.get(date) ?? [];
  const selected = q.time ? slots.find((s) => s.time === q.time) ?? null : null;
  const staleTime = Boolean(q.time && !selected && q.date === date);

  const barberName = isAny ? "Any available barber" : candidates[0].user.name;
  const base = { services: q.services, barber: q.barber };

  return (
    <>
      <BookingSteps current="schedule" query={base} />
      <BookingHeading
        eyebrow="Step 3 of 4"
        title="Pick your time"
        description={`${isAny ? "Showing times when any barber is free" : `Showing ${barberName}'s open times`} for ${resolved.totalDuration} minutes of service. All times in WIB (Jakarta).`}
      />

      <div className="grid grid-cols-1 gap-10 lg:grid-cols-[1fr_22rem]">
        <div className="min-w-0 space-y-8">
          <DateStrip
            dates={dates.map((d) => ({ date: d, slotCount: availability.get(d)?.length ?? 0 }))}
            selected={date}
            today={today}
            hrefFor={(d) => bookingHref("schedule", { ...base, date: d })}
          />

          <div>
            <h2 className="mb-5 font-display text-2xl">{formatShopDateLabel(date, today, "EEEE, d MMMM")}</h2>
            {staleTime && (
              <p role="alert" className="mb-5 border border-warning/40 bg-warning/10 px-4 py-3 text-sm text-warning">
                {q.time} is no longer available. Please choose another time.
              </p>
            )}
            <SlotGrid
              animationKey={date}
              slots={slots}
              selected={selected?.time ?? null}
              hrefFor={(time) => bookingHref("schedule", { ...base, date, time })}
              emptyMessage={
                firstOpen ? (
                  "No openings on this day. Try another date."
                ) : (
                  <>
                    No openings in the current booking window.{" "}
                    {!isAny && (
                      <Link
                        href={bookingHref("schedule", { ...base, barber: ANY_BARBER })}
                        className="text-primary underline-offset-4 hover:underline"
                      >
                        Try any available barber
                      </Link>
                    )}
                  </>
                )
              }
            />
          </div>
        </div>

        <BookingSummary
          className="h-fit lg:sticky lg:top-28"
          services={resolved.services}
          totalDuration={resolved.totalDuration}
          totalPrice={resolved.totalPrice}
          barberName={barberName}
          date={selected ? formatShopDateLabel(date, today, "EEE, d MMM yyyy") : null}
          time={selected?.time ?? null}
        >
          {selected ? (
            <Button asChild size="lg" className="w-full">
              <Link href={bookingHref("confirmation", { ...base, date, time: selected.time })}>
                Continue <ArrowRight />
              </Link>
            </Button>
          ) : (
            <p className="text-center text-sm text-muted-foreground">Choose a time to continue.</p>
          )}
        </BookingSummary>
      </div>

      {selected && (
        // Small screens: the summary sits below the slots, so keep the next step in reach.
        <div className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-background/92 backdrop-blur-md lg:hidden">
          <div className="flex items-center justify-between gap-4 px-5 py-3">
            <p className="text-sm">
              <span className="text-muted-foreground">{formatShopDateLabel(date, today)} · </span>
              <span className="font-display text-xl text-primary">{selected.time}</span>
            </p>
            <Button asChild>
              <Link href={bookingHref("confirmation", { ...base, date, time: selected.time })}>
                Continue <ArrowRight />
              </Link>
            </Button>
          </div>
        </div>
      )}
    </>
  );
}

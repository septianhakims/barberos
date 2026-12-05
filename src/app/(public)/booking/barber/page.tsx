import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowRight, Shuffle, Star } from "lucide-react";
import { BookingSteps } from "@/components/booking/booking-steps";
import { BookingHeading } from "@/components/booking/booking-heading";
import { BookingSummary } from "@/components/booking/booking-summary";
import { Reveal } from "@/components/motion/reveal";
import { getPublicBarbers } from "@/server/queries/public";
import {
  bookableDates,
  firstSlotPerBarber,
  getAvailability,
  getBookingSettings,
  getEligibleBarbers,
  resolveServices,
  type Slot,
} from "@/server/services/availability";
import { formatShopDateLabel } from "@/lib/format";
import { toShopDate, type ShopDate } from "@/lib/time";
import { ANY_BARBER, bookingHref, parseBookingQuery } from "@/lib/validation/booking";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Choose a barber" };

/** Step 2 — BK-002 / BK-003: a specific barber or Any Available Barber, with their next free slot. */
export default async function BookingBarberPage({ searchParams }: PageProps<"/booking/barber">) {
  const q = parseBookingQuery(await searchParams);
  const resolved = await resolveServices(q.services);
  if (!resolved) redirect(bookingHref("service", {}));

  const settings = await getBookingSettings();
  const [barbers, publicBarbers] = await Promise.all([
    getEligibleBarbers(resolved.services.map((s) => s.id)),
    getPublicBarbers(),
  ]);
  const dates = bookableDates(settings);
  const availability = await getAvailability({
    barberIds: barbers.map((b) => b.id),
    durationMinutes: resolved.totalDuration,
    dates,
    settings,
  });
  const firstSlots = firstSlotPerBarber(availability);
  const ratings = new Map(publicBarbers.map((b) => [b.id, b.rating]));
  const today = toShopDate(new Date());

  const slotDate = (slot: Slot): ShopDate => toShopDate(slot.startAt);
  const earliest = [...firstSlots.values()].sort((a, b) => a.startAt.getTime() - b.startAt.getTime())[0];
  const nextLabel = (slot: Slot | undefined) =>
    slot ? `${formatShopDateLabel(slotDate(slot), today)} · ${slot.time}` : null;

  return (
    <>
      <BookingSteps current="barber" query={{ services: q.services }} />
      <BookingHeading
        eyebrow="Step 2 of 4"
        title="Who's cutting?"
        description="Pick a barber you trust, or take the first available chair."
      />

      <div className="grid grid-cols-1 gap-10 lg:grid-cols-[1fr_22rem]">
        <div>
          {barbers.length === 0 ? (
            <div className="border border-dashed border-border p-10 text-center text-muted-foreground">
              No single barber offers this combination of services.{" "}
              <Link href={bookingHref("service", { services: q.services })} className="text-primary underline-offset-4 hover:underline">
                Change services
              </Link>
              .
            </div>
          ) : (
            <Reveal immediate stagger={0.06} as="ul" className="grid gap-4 sm:grid-cols-2">
              <li data-reveal className="sm:col-span-2">
                <ChoiceCard
                  href={
                    earliest
                      ? bookingHref("schedule", { services: q.services, barber: ANY_BARBER, date: slotDate(earliest) })
                      : null
                  }
                  title="Any available barber"
                  subtitle="Fastest way in — we assign whoever is free at your time."
                  next={nextLabel(earliest)}
                  media={
                    <span className="grid size-16 place-items-center rounded-full border border-primary/40 text-primary">
                      <Shuffle className="size-6" />
                    </span>
                  }
                />
              </li>
              {barbers.map((barber) => {
                const slot = firstSlots.get(barber.id);
                const rating = ratings.get(barber.id);
                return (
                  <li data-reveal key={barber.id}>
                    <ChoiceCard
                      href={
                        slot
                          ? bookingHref("schedule", { services: q.services, barber: barber.slug, date: slotDate(slot) })
                          : null
                      }
                      title={barber.user.name}
                      subtitle={
                        <>
                          {barber.title}
                          {rating && rating.count > 0 && (
                            <span className="ml-2 inline-flex items-center gap-1 text-foreground">
                              <Star className="size-3 fill-primary text-primary" aria-hidden />
                              {rating.average.toFixed(1)}
                              <span className="sr-only"> out of 5</span>
                            </span>
                          )}
                        </>
                      }
                      next={nextLabel(slot)}
                      media={
                        barber.photoUrl ? (
                          <Image
                            src={barber.photoUrl}
                            alt=""
                            width={64}
                            height={64}
                            className="size-16 rounded-full object-cover grayscale-[35%]"
                          />
                        ) : (
                          <span className="grid size-16 place-items-center rounded-full bg-muted font-display text-2xl">
                            {barber.user.name[0]}
                          </span>
                        )
                      }
                    />
                  </li>
                );
              })}
            </Reveal>
          )}
        </div>

        <BookingSummary
          className="h-fit lg:sticky lg:top-28"
          services={resolved.services}
          totalDuration={resolved.totalDuration}
          totalPrice={resolved.totalPrice}
        />
      </div>
    </>
  );
}

function ChoiceCard({
  href,
  title,
  subtitle,
  next,
  media,
}: {
  href: string | null;
  title: string;
  subtitle: React.ReactNode;
  next: string | null;
  media: React.ReactNode;
}) {
  const body = (
    <>
      {media}
      <span className="min-w-0 flex-1">
        <span className="block font-display text-2xl text-foreground">{title}</span>
        <span className="mt-1 block text-sm text-muted-foreground">{subtitle}</span>
        <span className={cn("mt-3 block text-xs tracking-wide", next ? "text-primary" : "text-muted-foreground")}>
          {next ? (
            <>
              Next available: <span className="whitespace-nowrap">{next}</span>
            </>
          ) : (
            "No openings in the current booking window"
          )}
        </span>
      </span>
      {href && <ArrowRight className="size-5 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-1 group-hover:text-primary" />}
    </>
  );
  const base = "group flex h-full items-center gap-5 border p-5";
  return href ? (
    <Link href={href} className={cn(base, "border-border transition-colors hover:border-primary/60 hover:bg-primary/[0.04]")}>
      {body}
    </Link>
  ) : (
    <div aria-disabled="true" className={cn(base, "border-border/60 opacity-50")}>
      {body}
    </div>
  );
}

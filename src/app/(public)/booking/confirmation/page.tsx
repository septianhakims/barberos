import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft, CalendarClock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { BookingSteps } from "@/components/booking/booking-steps";
import { BookingHeading } from "@/components/booking/booking-heading";
import { BookingSummary } from "@/components/booking/booking-summary";
import { BookingSuccessMark } from "@/components/booking/booking-success-mark";
import { ConfirmBookingForm } from "@/components/booking/confirm-booking-form";
import { AppointmentStatusBadge } from "@/components/appointments/status-badge";
import { Reveal } from "@/components/motion/reveal";
import { requireUser } from "@/server/auth/guards";
import { getOwnAppointment } from "@/server/queries/customer";
import { getBusinessSettings } from "@/server/queries/public";
import {
  getAvailability,
  getBookingSettings,
  getEligibleBarbers,
  resolveServices,
} from "@/server/services/availability";
import { formatDuration, formatInShopTz, formatRupiah, formatShopDateLabel } from "@/lib/format";
import { homeForRole } from "@/lib/roles";
import { hhmmToMinute, toShopDate } from "@/lib/time";
import { ANY_BARBER, bookingHref, bookingReferenceSchema, parseBookingQuery } from "@/lib/validation/booking";

export const metadata: Metadata = { title: "Confirm booking" };

/**
 * Step 4. Signed-in customers only (account required to book, PRD §13):
 * - without `ref`: review + confirm (BK-007). The slot is re-checked here and
 *   again inside the booking transaction.
 * - with `ref`: the booking confirmation screen (BK-011).
 */
export default async function BookingConfirmationPage({ searchParams }: PageProps<"/booking/confirmation">) {
  const sp = await searchParams;
  const user = await requireUser();

  if (user.role !== "CUSTOMER") {
    return (
      <div className="mx-auto mt-16 max-w-lg border border-border bg-card/40 p-8 text-center">
        <h1 className="font-display text-3xl">Customer accounts only</h1>
        <p className="mt-3 text-muted-foreground">
          You are signed in as staff. Online booking is for customer accounts; staff create bookings from the dashboard.
        </p>
        <Button asChild className="mt-6">
          <Link href={homeForRole(user.role)}>Go to dashboard</Link>
        </Button>
      </div>
    );
  }

  const ref = bookingReferenceSchema.safeParse(typeof sp.ref === "string" ? sp.ref : undefined);
  if (ref.success) return <BookingConfirmed customerId={user.id} reference={ref.data} />;

  const q = parseBookingQuery(sp);
  const resolved = await resolveServices(q.services);
  if (!resolved) redirect(bookingHref("service", { barber: q.barber }));
  if (!q.barber) redirect(bookingHref("barber", { services: q.services }));
  if (!q.date || !q.time) redirect(bookingHref("schedule", { services: q.services, barber: q.barber, date: q.date }));

  const settings = await getBookingSettings();
  const eligible = await getEligibleBarbers(resolved.services.map((s) => s.id));
  const isAny = q.barber === ANY_BARBER;
  const candidates = isAny ? eligible : eligible.filter((b) => b.slug === q.barber);
  if (candidates.length === 0) redirect(bookingHref("barber", { services: q.services }));

  const availability = await getAvailability({
    barberIds: candidates.map((b) => b.id),
    durationMinutes: resolved.totalDuration,
    dates: [q.date],
    settings,
  });
  const minute = hhmmToMinute(q.time);
  const stillFree = availability.get(q.date)?.some((s) => s.minute === minute) ?? false;
  const today = toShopDate(new Date());
  const scheduleHref = bookingHref("schedule", { services: q.services, barber: q.barber, date: q.date });
  const barberName = isAny ? "First available barber" : candidates[0].user.name;

  return (
    <>
      <BookingSteps current="confirmation" query={{ services: q.services, barber: q.barber, date: q.date, time: q.time }} />
      <BookingHeading
        eyebrow="Step 4 of 4"
        title="Confirm your booking"
        description="Check the details, add a note if you like, and reserve your chair."
      />

      <div className="grid grid-cols-1 gap-10 lg:grid-cols-[1fr_24rem]">
        <div className="space-y-8">
          <section aria-labelledby="who-heading" className="border border-border p-6">
            <h2 id="who-heading" className="eyebrow">
              Booking as
            </h2>
            <p className="mt-3 text-lg">{user.name}</p>
            <p className="text-sm text-muted-foreground">
              {user.email}
              {user.phone ? ` · ${user.phone}` : ""}
            </p>
            {!user.phone && (
              <p className="mt-3 text-xs text-muted-foreground">
                Tip:{" "}
                <Link href="/account/profile" className="text-primary underline-offset-4 hover:underline">
                  add a phone number
                </Link>{" "}
                so the shop can reach you if anything changes.
              </p>
            )}
          </section>

          {stillFree ? (
            <section aria-labelledby="note-heading">
              <h2 id="note-heading" className="sr-only">
                Confirm
              </h2>
              <ConfirmBookingForm services={q.services} barber={q.barber} date={q.date} time={q.time} />
              <p className="mt-4 text-xs leading-relaxed text-muted-foreground">
                Free cancellation and rescheduling online up to {formatDuration(settings.cancellationCutoffMinutes)} before
                your appointment.
              </p>
            </section>
          ) : (
            <div role="alert" className="border border-warning/40 bg-warning/10 p-6">
              <p className="text-warning">Sorry — {q.time} is no longer available.</p>
              <p className="mt-1 text-sm text-muted-foreground">Someone may have just booked it. Pick another time.</p>
              <Button asChild variant="outline" className="mt-4">
                <Link href={scheduleHref}>
                  <ArrowLeft /> Choose another time
                </Link>
              </Button>
            </div>
          )}
        </div>

        <BookingSummary
          className="h-fit lg:sticky lg:top-28"
          services={resolved.services}
          totalDuration={resolved.totalDuration}
          totalPrice={resolved.totalPrice}
          barberName={barberName}
          date={formatShopDateLabel(q.date, today, "EEE, d MMM yyyy")}
          time={q.time}
        />
      </div>
    </>
  );
}

async function BookingConfirmed({ customerId, reference }: { customerId: string; reference: string }) {
  const [a, shop] = await Promise.all([getOwnAppointment(customerId, reference), getBusinessSettings()]);
  if (!a) notFound();
  const pending = a.status === "PENDING";

  return (
    <Reveal immediate stagger={0.08} className="mx-auto max-w-2xl pt-10 text-center">
      <div data-reveal className="flex justify-center">
        <BookingSuccessMark />
      </div>
      <p data-reveal className="eyebrow mt-8">
        {pending ? "Request received" : "You're booked"}
      </p>
      <h1 data-reveal className="mt-4 font-display text-4xl leading-tight sm:text-6xl">
        {formatInShopTz(a.startAt, "EEEE, d MMMM")}
        <span className="block text-primary">{formatInShopTz(a.startAt, "HH:mm")} WIB</span>
      </h1>
      <p data-reveal className="mt-5 text-muted-foreground">
        with {a.barber.user.name} · {a.items.map((i) => i.serviceName).join(" + ")}
      </p>

      <dl data-reveal className="mx-auto mt-10 grid max-w-xl grid-cols-2 border border-border text-left sm:grid-cols-3">
        <div className="border-b border-border p-5 sm:border-r sm:border-b-0">
          <dt className="eyebrow">Reference</dt>
          <dd className="mt-2 font-mono text-lg text-primary">{a.reference}</dd>
        </div>
        <div className="border-b border-l border-border p-5 sm:border-b-0 sm:border-l-0 sm:border-r">
          <dt className="eyebrow">Status</dt>
          <dd className="mt-2">
            <AppointmentStatusBadge status={a.status} />
          </dd>
        </div>
        <div className="col-span-2 p-5 sm:col-span-1">
          <dt className="eyebrow">Pay at shop</dt>
          <dd className="mt-2 font-display text-xl tabular-nums">{formatRupiah(a.totalPrice)}</dd>
        </div>
      </dl>

      <p data-reveal className="mx-auto mt-8 max-w-md text-sm leading-relaxed text-muted-foreground">
        {pending
          ? "We'll confirm your booking shortly — check My appointments for updates."
          : "Please arrive a few minutes early."}
        {shop.address ? ` Find us at ${shop.address}${shop.city ? `, ${shop.city}` : ""}.` : ""}
      </p>

      <div data-reveal className="mt-10 flex flex-wrap justify-center gap-3">
        <Button asChild size="lg">
          <Link href={`/account/appointments/${a.reference}`}>
            <CalendarClock /> View booking
          </Link>
        </Button>
        <Button asChild size="lg" variant="outline">
          <Link href="/">Back to home</Link>
        </Button>
      </div>
    </Reveal>
  );
}

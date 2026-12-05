import type { Metadata } from "next";
import { BookingSteps } from "@/components/booking/booking-steps";
import { BookingHeading } from "@/components/booking/booking-heading";
import { ServicePicker } from "@/components/booking/service-picker";
import { getServiceMenu } from "@/server/queries/public";
import { getBookableBarberBySlug } from "@/server/services/availability";
import { ANY_BARBER, parseBookingQuery } from "@/lib/validation/booking";

export const metadata: Metadata = { title: "Choose services" };

/** Step 1 — BK-001. `?barber=slug` (from a barber profile) narrows the menu to what they offer. */
export default async function BookingServicePage({ searchParams }: PageProps<"/booking/service">) {
  const q = parseBookingQuery(await searchParams);
  const [groups, barber] = await Promise.all([
    getServiceMenu(),
    q.barber && q.barber !== ANY_BARBER ? getBookableBarberBySlug(q.barber) : null,
  ]);

  return (
    <>
      <BookingSteps current="service" query={{ barber: barber?.slug ?? (q.barber === ANY_BARBER ? ANY_BARBER : null) }} />
      <BookingHeading
        eyebrow="Step 1 of 4"
        title="What are we doing today?"
        description={
          barber
            ? `Booking with ${barber.name}. Choose one or more of the services they offer.`
            : "Choose one or more services. Combine a cut with a beard trim or a hot-towel shave."
        }
      />
      {groups.length === 0 ? (
        <p className="border border-dashed border-border p-10 text-center text-muted-foreground">
          Online booking is paused while we update our menu. Please check back shortly.
        </p>
      ) : (
        <ServicePicker
          groups={groups}
          initialSelected={q.services}
          barber={barber}
          barberChoice={q.barber === ANY_BARBER ? ANY_BARBER : null}
        />
      )}
    </>
  );
}

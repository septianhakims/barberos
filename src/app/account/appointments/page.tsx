import type { Metadata } from "next";
import Link from "next/link";
import { CalendarPlus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { AppointmentCard } from "@/components/account/appointment-card";
import { BOOKING_HREF } from "@/components/public/nav-links";
import { requireRole } from "@/server/auth/guards";
import { getCustomerStats, getUpcomingAppointments } from "@/server/queries/customer";
import { formatRupiah } from "@/lib/format";

export const metadata: Metadata = { title: "My appointments", robots: { index: false } };

export default async function AccountAppointmentsPage() {
  const user = await requireRole(["CUSTOMER"]);
  const [upcoming, stats] = await Promise.all([getUpcomingAppointments(user.id), getCustomerStats(user.id)]);

  return (
    <div className="space-y-12">
      <dl className="grid grid-cols-2 gap-px border border-border bg-border sm:grid-cols-3">
        <div className="bg-background p-5">
          <dt className="eyebrow">Upcoming</dt>
          <dd className="mt-2 font-display text-3xl">{upcoming.length}</dd>
        </div>
        <div className="bg-background p-5">
          <dt className="eyebrow">Visits</dt>
          <dd className="mt-2 font-display text-3xl">{stats.visits}</dd>
        </div>
        <div className="col-span-2 bg-background p-5 sm:col-span-1">
          <dt className="eyebrow">Total spent</dt>
          <dd className="mt-2 font-display text-3xl tabular-nums">{formatRupiah(stats.spent)}</dd>
        </div>
      </dl>

      <section aria-labelledby="upcoming-heading">
        <div className="flex items-end justify-between gap-4">
          <h2 id="upcoming-heading" className="font-display text-3xl">
            Upcoming appointments
          </h2>
          <Button asChild size="sm">
            <Link href={BOOKING_HREF}>
              <CalendarPlus /> New booking
            </Link>
          </Button>
        </div>
        {upcoming.length > 0 ? (
          <ul className="mt-6 space-y-3">
            {upcoming.map((a) => (
              <li key={a.id}>
                <AppointmentCard appointment={a} />
              </li>
            ))}
          </ul>
        ) : (
          <div className="mt-6 border border-dashed border-border p-10 text-center">
            <p className="font-display text-2xl">No upcoming appointments</p>
            <p className="mt-2 text-muted-foreground">Your next cut is a few clicks away.</p>
            <Button asChild className="mt-6">
              <Link href={BOOKING_HREF}>Book appointment</Link>
            </Button>
          </div>
        )}
      </section>
    </div>
  );
}

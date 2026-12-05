import type { Metadata } from "next";
import Link from "next/link";
import { PageTitle } from "@/components/dashboard/dashboard-shell";
import { EmptyState, Pagination, pageParam, param, withParams } from "@/components/dashboard/ui";
import { BarberAppointmentRow, NoBarberProfile } from "@/components/barber/barber-ui";
import { requireRole } from "@/server/auth/guards";
import { getBarberForUser, listBarberAppointments, toBarberListItem } from "@/server/queries/barber";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Appointments" };

/** BAR-001: the barber's own appointments only. */
export default async function BarberAppointmentsPage({ searchParams }: PageProps<"/barber/appointments">) {
  const user = await requireRole(["BARBER"]);
  const barber = await getBarberForUser(user.id);
  if (!barber) {
    return (
      <>
        <PageTitle title="Appointments" />
        <NoBarberProfile />
      </>
    );
  }
  const sp = await searchParams;
  const scope = param(sp, "scope") === "past" ? "past" : "upcoming";
  const page = pageParam(sp);
  const { rows, total, pages } = await listBarberAppointments(barber.id, scope, page);

  return (
    <>
      <PageTitle title="Appointments" description="Your bookings. Customers are shown by first name." />
      <nav aria-label="Appointment scope" className="mb-4 inline-flex rounded-md border border-border p-1">
        {(["upcoming", "past"] as const).map((s) => (
          <Link
            key={s}
            href={withParams("/barber/appointments", { scope: s === "upcoming" ? null : s })}
            aria-current={scope === s ? "page" : undefined}
            className={cn(
              "rounded px-3 py-1.5 text-sm capitalize",
              scope === s ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground",
            )}
          >
            {s}
          </Link>
        ))}
      </nav>
      {rows.length === 0 ? (
        <EmptyState>{scope === "upcoming" ? "No upcoming appointments." : "No past appointments yet."}</EmptyState>
      ) : (
        <ul className="divide-y divide-border rounded-lg border border-border bg-card">
          {rows.map((a) => (
            <BarberAppointmentRow key={a.id} a={toBarberListItem(a)} showDate />
          ))}
        </ul>
      )}
      <Pagination
        page={page}
        pages={pages}
        total={total}
        hrefFor={(p) => withParams("/barber/appointments", { scope: scope === "past" ? "past" : null, page: p })}
      />
    </>
  );
}

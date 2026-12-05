import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { PageTitle } from "@/components/dashboard/dashboard-shell";
import { Panel } from "@/components/dashboard/ui";
import { StatusActions } from "@/components/dashboard/status-actions";
import { CustomerNotes } from "@/components/dashboard/customer-notes";
import { AppointmentStatusBadge, APPOINTMENT_STATUS_LABEL } from "@/components/appointments/status-badge";
import { NoBarberProfile } from "@/components/barber/barber-ui";
import { requireRole } from "@/server/auth/guards";
import { getBarberAppointment, getBarberForUser } from "@/server/queries/barber";
import { allowedNextStatuses } from "@/server/services/operations";
import { getBookingSettings } from "@/server/services/availability";
import { bookingReferenceSchema } from "@/lib/validation/booking";
import { formatDuration, formatInShopTz } from "@/lib/format";

export const metadata: Metadata = { title: "Appointment" };

/** BAR-002/BAR-003: status updates and service notes on the barber's own appointment only. */
export default async function BarberAppointmentPage({ params }: PageProps<"/barber/appointments/[reference]">) {
  const user = await requireRole(["BARBER"]);
  const barber = await getBarberForUser(user.id);
  if (!barber) return <NoBarberProfile />;
  const { reference } = await params;
  const ref = bookingReferenceSchema.safeParse(decodeURIComponent(reference).toUpperCase());
  if (!ref.success) notFound();
  // Another barber's reference resolves to null: same 404 as a missing one.
  const a = await getBarberAppointment(barber.id, ref.data);
  if (!a) notFound();

  const settings = await getBookingSettings();
  const allowed = allowedNextStatuses({ id: user.id, role: user.role }, a, settings.noShowGraceMinutes);

  return (
    <>
      <Link href="/barber/appointments" className="mb-4 inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" /> Appointments
      </Link>
      <PageTitle
        title={a.customerFirstName}
        description={
          <span className="flex flex-wrap items-center gap-2">
            <span className="font-mono tabular-nums">
              {formatInShopTz(a.startAt, "EEE d MMM · HH:mm")}–{formatInShopTz(a.endAt, "HH:mm")}
            </span>
            <AppointmentStatusBadge status={a.status} />
            <span className="font-mono text-xs">{a.reference}</span>
          </span>
        }
        actions={<StatusActions reference={a.reference} allowed={allowed} />}
      />

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[3fr_2fr]">
        <div className="space-y-6">
          <Panel title="Services" description={formatDuration(a.totalDuration)}>
            <ul className="-my-2 divide-y divide-border text-sm">
              {a.items.map((item, i) => (
                <li key={i} className="flex justify-between gap-4 py-2.5">
                  <span>{item.serviceName}</span>
                  <span className="font-mono text-xs text-muted-foreground">{formatDuration(item.durationMinutes)}</span>
                </li>
              ))}
            </ul>
            {a.customerNotes && (
              <p className="mt-4 rounded-md bg-muted/40 p-3 text-sm">
                <span className="text-muted-foreground">Customer note: </span>
                {a.customerNotes}
              </p>
            )}
          </Panel>

          <Panel title="Timeline">
            <ol className="space-y-3 border-l border-border pl-4 text-sm">
              {a.statusHistory.map((h, i) => (
                <li key={i} className="relative">
                  <span aria-hidden className="absolute top-1.5 -left-[1.2rem] size-2 rounded-full bg-primary" />
                  <span>{h.fromStatus === h.toStatus ? "Rescheduled" : APPOINTMENT_STATUS_LABEL[h.toStatus]}</span>
                  <span className="ml-2 text-xs text-muted-foreground">{formatInShopTz(h.createdAt, "d MMM HH:mm")}</span>
                  {h.note && <span className="block text-xs text-muted-foreground">{h.note}</span>}
                </li>
              ))}
            </ol>
          </Panel>
        </div>

        <Panel
          title="Service notes"
          description={a.customerId ? `${a.previousVisits} previous visit${a.previousVisits === 1 ? "" : "s"} with you` : "Guest without an account"}
        >
          {a.customerId ? (
            <CustomerNotes customerId={a.customerId} notes={a.notes} canDelete={false} />
          ) : (
            <p className="text-sm text-muted-foreground">Notes are kept for registered customers only.</p>
          )}
        </Panel>
      </div>
    </>
  );
}

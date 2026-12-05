import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, CalendarClock, MessageCircle } from "lucide-react";
import { AppointmentStatusBadge, APPOINTMENT_STATUS_LABEL, PaymentStatusBadge } from "@/components/appointments/status-badge";
import { CancelBookingButton } from "@/components/account/booking-actions";
import { FormAlert } from "@/components/forms/form-fields";
import { Button } from "@/components/ui/button";
import { requireRole } from "@/server/auth/guards";
import { getBusinessSettings } from "@/server/queries/public";
import { isCustomerEditable } from "@/server/services/booking";
import { getOwnAppointment, UPCOMING_STATUSES } from "@/server/queries/customer";
import { formatDuration, formatInShopTz, formatRupiah } from "@/lib/format";
import { whatsappHref } from "@/lib/hours";

export const metadata: Metadata = { title: "Booking details", robots: { index: false } };

/**
 * Booking details (BK-008). Looked up by reference AND the signed-in customer's
 * id: another customer's reference returns 404, never their data (TC-006).
 */
export default async function AppointmentDetailPage({
  params,
  searchParams,
}: PageProps<"/account/appointments/[reference]">) {
  const user = await requireRole(["CUSTOMER"]);
  const [{ reference }, sp] = await Promise.all([params, searchParams]);
  const [a, settings] = await Promise.all([
    getOwnAppointment(user.id, decodeURIComponent(reference).toUpperCase()),
    getBusinessSettings(),
  ]);
  if (!a) notFound();

  const now = new Date();
  const editable = isCustomerEditable(a, settings.cancellationCutoffMinutes, now);
  const upcoming = UPCOMING_STATUSES.includes(a.status) && a.endAt > now;
  const when = `${formatInShopTz(a.startAt, "EEE d MMM, HH:mm")} WIB`;

  return (
    <article className="space-y-10">
      <Link href="/account/appointments" className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" /> My appointments
      </Link>

      <header className="flex flex-wrap items-start justify-between gap-6">
        <div>
          <p className="font-mono text-sm text-primary">{a.reference}</p>
          <h2 className="mt-2 font-display text-4xl">{formatInShopTz(a.startAt, "EEEE, d MMMM yyyy")}</h2>
          <p className="mt-2 text-lg text-muted-foreground">
            {formatInShopTz(a.startAt, "HH:mm")} – {formatInShopTz(a.endAt, "HH:mm")} WIB · with {a.barber.user.name}
          </p>
        </div>
        <AppointmentStatusBadge status={a.status} className="text-xs" />
      </header>

      {sp.rescheduled === "1" && <FormAlert tone="success" message={`Rescheduled — see you ${when}.`} />}

      {editable ? (
        <section aria-label="Manage booking" className="flex flex-wrap items-center gap-3 border border-border p-5">
          <p className="mr-auto text-sm text-muted-foreground">
            Plans changed? Reschedule or cancel online up to {formatDuration(settings.cancellationCutoffMinutes)} before
            your appointment.
          </p>
          <Button asChild variant="outline">
            <Link href={`/account/appointments/${a.reference}/reschedule`}>
              <CalendarClock /> Reschedule
            </Link>
          </Button>
          <CancelBookingButton reference={a.reference} when={when} />
        </section>
      ) : (
        upcoming &&
        (a.status === "PENDING" || a.status === "CONFIRMED") && (
          <section aria-label="Manage booking" className="flex flex-wrap items-center gap-3 border border-border p-5">
            <p className="mr-auto text-sm text-muted-foreground">
              It&apos;s less than {formatDuration(settings.cancellationCutoffMinutes)} to your appointment, so changes
              can&apos;t be made online. Please contact the shop.
            </p>
            {settings.whatsapp && (
              <Button asChild variant="outline">
                <a
                  href={whatsappHref(settings.whatsapp, `Hi BARBEROS, about my booking ${a.reference} (${when}).`)}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  <MessageCircle /> WhatsApp the shop
                </a>
              </Button>
            )}
          </section>
        )
      )}

      {a.status === "CANCELLED" && (
        <p className="border border-border bg-muted/40 p-4 text-sm text-muted-foreground">
          Cancelled{a.cancelledAt ? ` on ${formatInShopTz(a.cancelledAt, "d MMM yyyy, HH:mm")}` : ""}
          {a.cancelReason ? ` — ${a.cancelReason}` : ""}.
        </p>
      )}

      <section aria-labelledby="services-heading">
        <h3 id="services-heading" className="eyebrow">
          Services
        </h3>
        <ul className="mt-4 divide-y divide-border border-y border-border">
          {a.items.map((item, i) => (
            <li key={i} className="flex items-baseline justify-between gap-4 py-4">
              <span>
                {item.serviceName}
                <span className="ml-3 font-mono text-xs text-muted-foreground">{formatDuration(item.durationMinutes)}</span>
              </span>
              <span className="font-display text-lg tabular-nums">{formatRupiah(item.price)}</span>
            </li>
          ))}
          <li className="flex items-baseline justify-between gap-4 py-4">
            <span className="text-muted-foreground">Total · {formatDuration(a.totalDuration)}</span>
            <span className="font-display text-2xl tabular-nums text-primary">{formatRupiah(a.totalPrice)}</span>
          </li>
        </ul>
        <p className="mt-3 text-xs text-muted-foreground">
          Prices are fixed at the time of booking. Pay at the shop — cash or QRIS.
        </p>
      </section>

      <div className="grid gap-10 md:grid-cols-2">
        <section aria-labelledby="payment-heading">
          <h3 id="payment-heading" className="eyebrow">
            Payment
          </h3>
          {a.transaction ? (
            <dl className="mt-4 space-y-2 text-sm">
              <div className="flex justify-between">
                <dt className="text-muted-foreground">Status</dt>
                <dd><PaymentStatusBadge status={a.transaction.status} /></dd>
              </div>
              {a.transaction.method && (
                <div className="flex justify-between">
                  <dt className="text-muted-foreground">Method</dt>
                  <dd>{a.transaction.method}</dd>
                </div>
              )}
              <div className="flex justify-between">
                <dt className="text-muted-foreground">Receipt</dt>
                <dd className="font-mono">
                  {a.transaction.status === "PAID" || a.transaction.status === "REFUNDED" ? (
                    <Link href={`/account/appointments/${a.reference}/receipt`} className="text-primary hover:underline">
                      {a.transaction.receiptNumber}
                    </Link>
                  ) : (
                    a.transaction.receiptNumber
                  )}
                </dd>
              </div>
              {a.transaction.paidAt && (
                <div className="flex justify-between">
                  <dt className="text-muted-foreground">Paid</dt>
                  <dd>{formatInShopTz(a.transaction.paidAt, "d MMM yyyy, HH:mm")}</dd>
                </div>
              )}
            </dl>
          ) : (
            <p className="mt-4 text-sm text-muted-foreground">Pay at the shop after your service.</p>
          )}
        </section>

        <section aria-labelledby="timeline-heading">
          <h3 id="timeline-heading" className="eyebrow">
            Timeline
          </h3>
          <ol className="mt-4 space-y-3 border-l border-border pl-5 text-sm">
            {a.statusHistory.map((h, i) => (
              <li key={i} className="relative">
                <span aria-hidden className="absolute top-1.5 -left-[1.42rem] size-2 rounded-full bg-primary" />
                <span className="text-foreground">
                  {h.fromStatus === h.toStatus ? "Rescheduled" : APPOINTMENT_STATUS_LABEL[h.toStatus]}
                </span>
                <span className="ml-2 text-muted-foreground">{formatInShopTz(h.createdAt, "d MMM, HH:mm")}</span>
                {h.note && h.fromStatus === h.toStatus && (
                  <span className="block text-xs text-muted-foreground">{h.note}</span>
                )}
              </li>
            ))}
          </ol>
        </section>
      </div>

      {a.customerNotes && (
        <section>
          <h3 className="eyebrow">Your note</h3>
          <p className="mt-3 text-muted-foreground">{a.customerNotes}</p>
        </section>
      )}
    </article>
  );
}

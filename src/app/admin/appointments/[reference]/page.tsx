import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, FileText, Mail, Phone } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PageTitle } from "@/components/dashboard/dashboard-shell";
import { Panel } from "@/components/dashboard/ui";
import { StatusActions } from "@/components/dashboard/status-actions";
import { RecordPaymentDialog, RefundDialog } from "@/components/dashboard/payment-forms";
import { FormAlert } from "@/components/forms/form-fields";
import { AppointmentStatusBadge, APPOINTMENT_STATUS_LABEL, PaymentStatusBadge } from "@/components/appointments/status-badge";
import { requireRole } from "@/server/auth/guards";
import { customerDisplayName, getStaffAppointment } from "@/server/queries/admin";
import { allowedNextStatuses } from "@/server/services/operations";
import { getBookingSettings } from "@/server/services/availability";
import { ADMIN_ROLES } from "@/lib/roles";
import { formatDuration, formatInShopTz, formatRupiah } from "@/lib/format";
import { telHref } from "@/lib/hours";

export const metadata: Metadata = { title: "Appointment" };

const SOURCE_LABEL = { ONLINE: "Online booking", WALK_IN: "Walk-in", STAFF: "Booked by staff" } as const;

export default async function AdminAppointmentPage({ params, searchParams }: PageProps<"/admin/appointments/[reference]">) {
  const user = await requireRole(ADMIN_ROLES);
  const [{ reference }, sp] = await Promise.all([params, searchParams]);
  const a = await getStaffAppointment(decodeURIComponent(reference).toUpperCase());
  if (!a) notFound();

  const settings = await getBookingSettings();
  const allowed = allowedNextStatuses({ id: user.id, role: user.role }, a, settings.noShowGraceMinutes);
  const trx = a.transaction;
  const canPay = a.status !== "CANCELLED" && a.status !== "NO_SHOW" && (!trx || trx.status === "UNPAID" || trx.status === "VOID");
  const refundable = trx && trx.status === "PAID" ? trx.total - trx.refundedAmount : 0;

  return (
    <>
      <Link href="/admin/appointments" className="mb-4 inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" /> Appointments
      </Link>
      <PageTitle
        title={`${formatInShopTz(a.startAt, "EEE d MMM")} · ${formatInShopTz(a.startAt, "HH:mm")}–${formatInShopTz(a.endAt, "HH:mm")}`}
        description={
          <span className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-primary">{a.reference}</span>
            <AppointmentStatusBadge status={a.status} />
            {trx && <PaymentStatusBadge status={trx.status} />}
            <span>· {SOURCE_LABEL[a.source]}</span>
          </span>
        }
        actions={<StatusActions reference={a.reference} allowed={allowed} />}
      />
      {sp.created === "1" && <FormAlert tone="success" message={`Booking ${a.reference} created.`} />}

      <div className="mt-6 grid grid-cols-1 gap-6 xl:grid-cols-[3fr_2fr]">
        <div className="space-y-6">
          <Panel title="Services" description={`${formatDuration(a.totalDuration)} with ${a.barber.user.name}`}>
            <ul className="-my-2 divide-y divide-border text-sm">
              {a.items.map((item, i) => (
                <li key={i} className="flex justify-between gap-4 py-2.5">
                  <span>
                    {item.serviceName}
                    <span className="ml-2 font-mono text-xs text-muted-foreground">{formatDuration(item.durationMinutes)}</span>
                  </span>
                  <span className="tabular-nums">{formatRupiah(item.price)}</span>
                </li>
              ))}
              <li className="flex justify-between gap-4 py-2.5 font-medium">
                <span>Total</span>
                <span className="tabular-nums">{formatRupiah(a.totalPrice)}</span>
              </li>
            </ul>
            {a.customerNotes && (
              <p className="mt-4 rounded-md bg-muted/40 p-3 text-sm">
                <span className="text-muted-foreground">Customer note: </span>
                {a.customerNotes}
              </p>
            )}
            {a.cancelReason && (
              <p className="mt-4 rounded-md border border-border p-3 text-sm text-muted-foreground">
                Cancelled{a.cancelledAt ? ` ${formatInShopTz(a.cancelledAt, "d MMM HH:mm")}` : ""}: {a.cancelReason}
              </p>
            )}
          </Panel>

          <Panel
            title="Payment"
            actions={
              <>
                {canPay && <RecordPaymentDialog reference={a.reference} amount={a.totalPrice} />}
                {refundable > 0 && trx && <RefundDialog transactionId={trx.id} refundable={refundable} />}
                {trx && (trx.status === "PAID" || trx.status === "REFUNDED") && (
                  <Button asChild variant="outline" size="sm">
                    <Link href={`/admin/transactions/${trx.receiptNumber}`}>
                      <FileText /> Receipt
                    </Link>
                  </Button>
                )}
              </>
            }
          >
            {!trx ? (
              <p className="text-sm text-muted-foreground">
                No bill yet. A bill opens when the service starts; you can also record a payment directly.
              </p>
            ) : (
              <dl className="grid grid-cols-2 gap-x-6 gap-y-3 text-sm sm:grid-cols-3">
                <Item label="Receipt" value={<span className="font-mono">{trx.receiptNumber}</span>} />
                <Item label="Status" value={<PaymentStatusBadge status={trx.status} />} />
                <Item label="Method" value={trx.method ?? "—"} />
                <Item label="Subtotal" value={formatRupiah(trx.subtotal)} />
                <Item label="Discount" value={formatRupiah(trx.discount)} />
                <Item label="Total" value={formatRupiah(trx.total)} />
                {trx.paidAt && <Item label="Paid" value={formatInShopTz(trx.paidAt, "d MMM yyyy HH:mm")} />}
                {trx.recordedBy && <Item label="Recorded by" value={trx.recordedBy.name} />}
                {trx.paymentRef && <Item label="QRIS ref" value={<span className="font-mono">{trx.paymentRef}</span>} />}
                {trx.refundedAmount > 0 && (
                  <Item
                    label="Refunded"
                    value={`${formatRupiah(trx.refundedAmount)}${trx.refundReason ? ` · ${trx.refundReason}` : ""}`}
                  />
                )}
                {trx.notes && <Item label="Notes" value={trx.notes} />}
              </dl>
            )}
          </Panel>
        </div>

        <div className="space-y-6">
          <Panel title="Customer">
            <p className="font-medium">{customerDisplayName(a)}</p>
            {a.customer ? (
              <div className="mt-2 space-y-1 text-sm text-muted-foreground">
                <p className="flex items-center gap-2">
                  <Mail className="size-3.5" /> {a.customer.email}
                </p>
                {a.customer.phone && (
                  <a href={telHref(a.customer.phone)} className="flex items-center gap-2 hover:text-foreground">
                    <Phone className="size-3.5" /> {a.customer.phone}
                  </a>
                )}
                <Button asChild variant="outline" size="sm" className="mt-3">
                  <Link href={`/admin/customers/${a.customer.id}`}>Customer record</Link>
                </Button>
              </div>
            ) : (
              <p className="mt-1 text-sm text-muted-foreground">
                Guest without an account{a.guestPhone ? ` · ${a.guestPhone}` : ""}
              </p>
            )}
            {a.review && (
              <p className="mt-4 border-t border-border pt-3 text-sm">
                <span className="text-primary">{"★".repeat(a.review.rating)}</span>
                {a.review.comment && <span className="mt-1 block text-muted-foreground">“{a.review.comment}”</span>}
              </p>
            )}
          </Panel>

          <Panel title="Timeline">
            <ol className="space-y-3 border-l border-border pl-4 text-sm">
              {a.statusHistory.map((h, i) => (
                <li key={i} className="relative">
                  <span aria-hidden className="absolute top-1.5 -left-[1.2rem] size-2 rounded-full bg-primary" />
                  <span>{h.fromStatus === h.toStatus ? "Rescheduled" : APPOINTMENT_STATUS_LABEL[h.toStatus]}</span>
                  <span className="ml-2 text-xs text-muted-foreground">
                    {formatInShopTz(h.createdAt, "d MMM HH:mm")}
                    {h.changedBy ? ` · ${h.changedBy.name}` : ""}
                  </span>
                  {h.note && <span className="block text-xs text-muted-foreground">{h.note}</span>}
                </li>
              ))}
            </ol>
          </Panel>
        </div>
      </div>
    </>
  );
}

function Item({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div>
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="mt-0.5">{value}</dd>
    </div>
  );
}

import { PaymentStatusBadge } from "@/components/appointments/status-badge";
import { formatInShopTz, formatRupiah } from "@/lib/format";
import type { Receipt } from "@/server/queries/admin";

/** Basic receipt (PRD §4.9). Print-friendly: `print:` styles drop the dark theme. */
export function ReceiptView({
  receipt,
  shop,
}: {
  receipt: Receipt;
  shop: { shopName: string; address: string | null; city: string | null; phone: string | null };
}) {
  const a = receipt.appointment;
  const customer = a.customer?.name ?? a.guestName ?? "Guest";
  return (
    <article className="mx-auto max-w-md rounded-lg border border-border bg-card p-8 font-mono text-sm print:max-w-none print:border-0 print:bg-white print:p-0 print:text-black">
      <header className="text-center">
        <p className="font-display text-2xl tracking-[0.2em] print:text-black">{shop.shopName}</p>
        {shop.address && (
          <p className="mt-1 text-xs text-muted-foreground print:text-black">
            {shop.address}
            {shop.city ? `, ${shop.city}` : ""}
          </p>
        )}
        {shop.phone && <p className="text-xs text-muted-foreground print:text-black">{shop.phone}</p>}
      </header>

      <dl className="mt-6 space-y-1 border-y border-dashed border-border py-4 text-xs print:border-black">
        <Row label="Receipt" value={receipt.receiptNumber} />
        <Row label="Booking" value={a.reference} />
        <Row label="Date" value={formatInShopTz(receipt.paidAt ?? receipt.createdAt, "d MMM yyyy HH:mm")} />
        <Row label="Customer" value={customer} />
        <Row label="Barber" value={a.barber.user.name} />
      </dl>

      <ul className="space-y-1.5 py-4">
        {a.items.map((item, i) => (
          <li key={i} className="flex justify-between gap-4">
            <span>{item.serviceName}</span>
            <span className="tabular-nums">{formatRupiah(item.price)}</span>
          </li>
        ))}
      </ul>

      <dl className="space-y-1 border-t border-dashed border-border pt-4 print:border-black">
        <Row label="Subtotal" value={formatRupiah(receipt.subtotal)} />
        {receipt.discount > 0 && <Row label="Discount" value={`− ${formatRupiah(receipt.discount)}`} />}
        <div className="flex justify-between gap-4 pt-1 text-base font-semibold">
          <dt>Total</dt>
          <dd className="tabular-nums">{formatRupiah(receipt.total)}</dd>
        </div>
        {receipt.refundedAmount > 0 && <Row label="Refunded" value={`− ${formatRupiah(receipt.refundedAmount)}`} />}
        <Row label="Paid by" value={receipt.method ?? "—"} />
        {receipt.paymentRef && <Row label="Reference" value={receipt.paymentRef} />}
      </dl>

      <footer className="mt-6 flex flex-col items-center gap-2 text-center text-xs text-muted-foreground print:text-black">
        <PaymentStatusBadge status={receipt.status} className="print:hidden" />
        <span className="hidden print:inline">Status: {receipt.status}</span>
        {receipt.recordedBy && <span>Served by {receipt.recordedBy.name}</span>}
        <span>Thank you for visiting.</span>
      </footer>
    </article>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-4">
      <dt className="text-muted-foreground print:text-black">{label}</dt>
      <dd className="text-right tabular-nums">{value}</dd>
    </div>
  );
}

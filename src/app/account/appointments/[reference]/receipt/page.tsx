import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { ReceiptView } from "@/components/receipt/receipt";
import { PrintButton } from "@/components/receipt/print-button";
import { requireRole } from "@/server/auth/guards";
import { getOwnAppointment } from "@/server/queries/customer";
import { getReceipt } from "@/server/queries/admin";
import { getBusinessSettings } from "@/server/queries/public";

export const metadata: Metadata = { title: "Receipt", robots: { index: false } };

/** Customer's own receipt (PRD §4.9). Scoped by customer id at both lookups. */
export default async function CustomerReceiptPage({ params }: PageProps<"/account/appointments/[reference]/receipt">) {
  const user = await requireRole(["CUSTOMER"]);
  const { reference } = await params;
  const a = await getOwnAppointment(user.id, decodeURIComponent(reference).toUpperCase());
  const trx = a?.transaction;
  if (!a || !trx || (trx.status !== "PAID" && trx.status !== "REFUNDED")) notFound();
  const [receipt, shop] = await Promise.all([getReceipt(trx.receiptNumber, user.id), getBusinessSettings()]);
  if (!receipt) notFound();

  return (
    <div>
      <div className="mb-6 flex items-center justify-between print:hidden">
        <Link
          href={`/account/appointments/${a.reference}`}
          className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="size-4" /> Booking {a.reference}
        </Link>
        <PrintButton />
      </div>
      <ReceiptView receipt={receipt} shop={shop} />
    </div>
  );
}

import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { ReceiptView } from "@/components/receipt/receipt";
import { PrintButton } from "@/components/receipt/print-button";
import { requireRole } from "@/server/auth/guards";
import { getReceipt } from "@/server/queries/admin";
import { getBusinessSettings } from "@/server/queries/public";
import { ADMIN_ROLES } from "@/lib/roles";

export const metadata: Metadata = { title: "Receipt" };

export default async function AdminReceiptPage({ params }: PageProps<"/admin/transactions/[receipt]">) {
  await requireRole(ADMIN_ROLES);
  const { receipt: number } = await params;
  const [receipt, shop] = await Promise.all([getReceipt(decodeURIComponent(number).toUpperCase()), getBusinessSettings()]);
  if (!receipt) notFound();
  return (
    <>
      <div className="mb-6 flex items-center justify-between print:hidden">
        <Link href={`/admin/appointments/${receipt.appointment.reference}`} className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground">
          <ArrowLeft className="size-4" /> {receipt.appointment.reference}
        </Link>
        <PrintButton />
      </div>
      <ReceiptView receipt={receipt} shop={shop} />
    </>
  );
}

import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { PageTitle } from "@/components/dashboard/dashboard-shell";
import { WalkInForm } from "@/components/dashboard/walk-in-form";
import { requireRole } from "@/server/auth/guards";
import { getBookingOptions } from "@/server/queries/admin";
import { ADMIN_ROLES } from "@/lib/roles";
import { toShopDate } from "@/lib/time";

export const metadata: Metadata = { title: "New walk-in" };

export default async function NewWalkInPage() {
  await requireRole(ADMIN_ROLES);
  const options = await getBookingOptions();
  return (
    <>
      <Link href="/admin/appointments" className="mb-4 inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" /> Appointments
      </Link>
      <PageTitle title="New walk-in" description="Add a walk-in or phone booking to the same schedule customers book from." />
      <WalkInForm options={options} today={toShopDate(new Date())} />
    </>
  );
}

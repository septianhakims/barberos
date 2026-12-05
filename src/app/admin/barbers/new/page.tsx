import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { PageTitle } from "@/components/dashboard/dashboard-shell";
import { Panel } from "@/components/dashboard/ui";
import { BarberProfileForm } from "@/components/dashboard/barber-forms";
import { requireRole } from "@/server/auth/guards";
import { getAllServicesBrief } from "@/server/queries/admin";
import { ADMIN_ROLES } from "@/lib/roles";

export const metadata: Metadata = { title: "New barber" };

/** BAR-001: creates the barber's login (role BARBER) and profile together. Shifts are set on the next screen. */
export default async function NewBarberPage() {
  await requireRole(ADMIN_ROLES);
  const services = await getAllServicesBrief();
  return (
    <>
      <Link href="/admin/barbers" className="mb-4 inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" /> Barbers
      </Link>
      <PageTitle title="New barber" description="After creating the profile, set their weekly shifts so customers can book them." />
      <Panel title="Profile & login">
        <BarberProfileForm
          defaults={{
            name: "",
            phone: "",
            title: "Barber",
            bio: "",
            specialties: "",
            yearsExperience: "",
            instagram: "",
            photoUrl: "",
            sortOrder: "10",
            serviceIds: services.filter((s) => s.isActive).map((s) => s.id),
          }}
          services={services}
        />
      </Panel>
    </>
  );
}

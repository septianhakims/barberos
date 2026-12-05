import type { Metadata } from "next";
import Link from "next/link";
import { ExternalLink } from "lucide-react";
import { PageTitle } from "@/components/dashboard/dashboard-shell";
import { Panel } from "@/components/dashboard/ui";
import { ChangePasswordForm, ProfileForm } from "@/components/account/profile-forms";
import { SelfProfileForm } from "@/components/barber/self-profile-form";
import { NoBarberProfile } from "@/components/barber/barber-ui";
import { requireRole } from "@/server/auth/guards";
import { getBarberForUser } from "@/server/queries/barber";

export const metadata: Metadata = { title: "Profile" };

export default async function BarberProfilePage() {
  const user = await requireRole(["BARBER"]);
  const barber = await getBarberForUser(user.id);

  return (
    <>
      <PageTitle
        title="Profile"
        description={barber?.title ?? undefined}
        actions={
          barber?.isActive ? (
            <Link
              href={`/barbers/${barber.slug}`}
              target="_blank"
              className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground"
            >
              Public profile <ExternalLink className="size-3.5" />
            </Link>
          ) : undefined
        }
      />
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        {barber ? (
          <Panel title="Public profile" description="Shown on the website. Photo and services are managed by an admin.">
            <SelfProfileForm
              defaults={{ bio: barber.bio ?? "", specialties: barber.specialties.join(", "), instagram: barber.instagram ?? "" }}
            />
          </Panel>
        ) : (
          <NoBarberProfile />
        )}
        <div className="space-y-6">
          <Panel title="Account">
            <ProfileForm email={user.email} defaults={{ name: user.name, phone: user.phone ?? "" }} />
          </Panel>
          <Panel title="Password" description="Changing it signs out your other devices.">
            <ChangePasswordForm />
          </Panel>
        </div>
      </div>
    </>
  );
}

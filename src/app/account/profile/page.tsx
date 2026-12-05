import type { Metadata } from "next";
import { ChangePasswordForm, ProfileForm } from "@/components/account/profile-forms";
import { requireRole } from "@/server/auth/guards";

export const metadata: Metadata = { title: "Profile", robots: { index: false } };

export default async function AccountProfilePage() {
  const user = await requireRole(["CUSTOMER"]);

  return (
    <div className="grid gap-16 md:grid-cols-2">
      <section aria-labelledby="profile-heading">
        <h2 id="profile-heading" className="font-display text-3xl">
          Profile
        </h2>
        <p className="mt-2 mb-8 text-sm text-muted-foreground">Used to confirm your bookings.</p>
        <ProfileForm email={user.email} defaults={{ name: user.name, phone: user.phone ?? "" }} />
      </section>
      <section aria-labelledby="password-heading">
        <h2 id="password-heading" className="font-display text-3xl">
          Password
        </h2>
        <p className="mt-2 mb-8 text-sm text-muted-foreground">Changing it signs out your other devices.</p>
        <ChangePasswordForm />
      </section>
    </div>
  );
}

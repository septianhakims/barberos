import { SiteHeader } from "@/components/public/site-header";
import { SiteFooter } from "@/components/public/site-footer";
import { AccountNav } from "@/components/account/account-nav";
import { requireRole } from "@/server/auth/guards";
import { getBusinessSettings, getOperatingHours } from "@/server/queries/public";
import { getMyNotifications } from "@/server/queries/notifications";
import { NotificationBell } from "@/components/dashboard/notification-bell";

/** Customer area. Server-side guard: CUSTOMER role only (staff are sent to /forbidden). */
export default async function AccountLayout({ children }: LayoutProps<"/account">) {
  const user = await requireRole(["CUSTOMER"]);
  const [settings, hours, notifications] = await Promise.all([
    getBusinessSettings(),
    getOperatingHours(),
    getMyNotifications(user.id),
  ]);

  return (
    <>
      <SiteHeader />
      <main id="main" className="flex-1">
        <div className="border-b border-border">
          <div className="mx-auto max-w-5xl px-5 pt-32 pb-8 sm:px-8">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="eyebrow">My account</p>
                <h1 className="mt-3 font-display text-4xl sm:text-5xl">Hello, {user.name.split(" ")[0]}</h1>
              </div>
              {/* Booking updates from the shop: confirmations, staff cancellations, payments. */}
              <NotificationBell items={notifications.items} unread={notifications.unread} className="mt-1" />
            </div>
            <AccountNav />
          </div>
        </div>
        <div className="mx-auto max-w-5xl px-5 py-12 sm:px-8">{children}</div>
      </main>
      <SiteFooter settings={settings} hours={hours} />
    </>
  );
}

import type { Metadata } from "next";
import { DashboardShell, type DashboardNavItem } from "@/components/dashboard/dashboard-shell";
import { requireRole } from "@/server/auth/guards";
import { getMyNotifications } from "@/server/queries/notifications";

export const metadata: Metadata = { title: { default: "Barber", template: "%s · BARBEROS" }, robots: { index: false } };

const NAV: DashboardNavItem[] = [
  { href: "/barber/dashboard", label: "Today", icon: "dashboard" },
  { href: "/barber/appointments", label: "Appointments", icon: "appointments" },
  { href: "/barber/schedule", label: "My schedule", icon: "schedule" },
  { href: "/barber/profile", label: "Profile", icon: "profile" },
];

/** Barber workspace. Server-side guard: BARBER only. */
export default async function BarberLayout({ children }: LayoutProps<"/barber">) {
  const user = await requireRole(["BARBER"]);
  const notifications = await getMyNotifications(user.id);
  return (
    <DashboardShell nav={NAV} user={{ name: user.name, role: user.role }} areaLabel="Barber workspace" notifications={notifications}>
      {children}
    </DashboardShell>
  );
}

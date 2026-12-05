import type { Metadata } from "next";
import { DashboardShell, type DashboardNavItem } from "@/components/dashboard/dashboard-shell";
import { requireRole } from "@/server/auth/guards";
import { getMyNotifications } from "@/server/queries/notifications";
import { ADMIN_ROLES } from "@/lib/roles";

export const metadata: Metadata = { title: { default: "Admin", template: "%s · Admin · BARBEROS" }, robots: { index: false } };

const NAV: DashboardNavItem[] = [
  { href: "/admin/dashboard", label: "Dashboard", icon: "dashboard" },
  { href: "/admin/appointments", label: "Appointments", icon: "appointments" },
  { href: "/admin/barbers", label: "Barbers", icon: "barbers" },
  { href: "/admin/services", label: "Services", icon: "services" },
  { href: "/admin/customers", label: "Customers", icon: "customers" },
  { href: "/admin/transactions", label: "Transactions", icon: "transactions" },
  { href: "/admin/reports", label: "Reports", icon: "reports" },
  { href: "/admin/settings", label: "Settings", icon: "settings" },
];

/** Admin area. Server-side guard: ADMIN or SUPER_ADMIN only (TC-005). */
export default async function AdminLayout({ children }: LayoutProps<"/admin">) {
  const user = await requireRole(ADMIN_ROLES);
  const notifications = await getMyNotifications(user.id);
  const nav = user.role === "SUPER_ADMIN" ? [...NAV, { href: "/admin/users", label: "Users & roles", icon: "users" as const }] : NAV;
  return (
    <DashboardShell nav={nav} user={{ name: user.name, role: user.role }} areaLabel="Management" notifications={notifications}>
      {children}
    </DashboardShell>
  );
}

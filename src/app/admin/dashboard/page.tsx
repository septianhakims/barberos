import type { Metadata } from "next";
import Link from "next/link";
import { CalendarPlus, Star } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PageTitle } from "@/components/dashboard/dashboard-shell";
import { EmptyState, Panel, StatGrid } from "@/components/dashboard/ui";
import { RankBars } from "@/components/dashboard/charts";
import { AppointmentStatusBadge, PaymentStatusBadge } from "@/components/appointments/status-badge";
import { requireRole } from "@/server/auth/guards";
import { customerDisplayName, getAdminDashboard } from "@/server/queries/admin";
import { ADMIN_ROLES } from "@/lib/roles";
import { formatInShopTz, formatRupiah } from "@/lib/format";

export const metadata: Metadata = { title: "Dashboard" };

/** PRD §4.10 admin dashboard: every figure comes from the database. */
export default async function AdminDashboardPage() {
  await requireRole(ADMIN_ROLES);
  const d = await getAdminDashboard();

  return (
    <>
      <PageTitle
        title="Dashboard"
        description={formatInShopTz(new Date(), "EEEE, d MMMM yyyy")}
        actions={
          <Button asChild>
            <Link href="/admin/appointments/new">
              <CalendarPlus /> New walk-in
            </Link>
          </Button>
        }
      />

      <StatGrid
        items={[
          { label: "Appointments today", value: String(d.kpis.todayCount) },
          { label: "Pending confirmation", value: String(d.kpis.pending) },
          { label: "Revenue today", value: formatRupiah(d.kpis.revenueToday), hint: "Paid, net of refunds" },
          { label: "Customers", value: d.kpis.customers.toLocaleString("id-ID") },
        ]}
      />

      <div className="mt-6 grid grid-cols-1 gap-6 xl:grid-cols-[3fr_2fr]">
        <Panel
          title="Today's queue"
          description={`${d.queue.length} appointment${d.queue.length === 1 ? "" : "s"}`}
          actions={
            <Button asChild variant="ghost" size="sm">
              <Link href={`/admin/appointments?date=${d.today}`}>Open schedule</Link>
            </Button>
          }
        >
          {d.queue.length === 0 ? (
            <EmptyState>No appointments today.</EmptyState>
          ) : (
            <ol className="-my-2 divide-y divide-border">
              {d.queue.map((a) => (
                <li key={a.id}>
                  <Link
                    href={`/admin/appointments/${a.reference}`}
                    className="flex flex-wrap items-center gap-x-4 gap-y-1 py-2.5 text-sm hover:text-primary"
                  >
                    <span className="w-24 font-mono tabular-nums text-muted-foreground">
                      {formatInShopTz(a.startAt, "HH:mm")}–{formatInShopTz(a.endAt, "HH:mm")}
                    </span>
                    <span className="min-w-0 flex-1 truncate">
                      {customerDisplayName(a)}
                      <span className="ml-2 text-muted-foreground">
                        {a.items.map((i) => i.serviceName).join(" + ")} · {a.barber.user.name}
                      </span>
                    </span>
                    <AppointmentStatusBadge status={a.status} />
                  </Link>
                </li>
              ))}
            </ol>
          )}
        </Panel>

        <Panel
          title="Recent transactions"
          actions={
            <Button asChild variant="ghost" size="sm">
              <Link href="/admin/transactions">All transactions</Link>
            </Button>
          }
        >
          {d.recentTransactions.length === 0 ? (
            <EmptyState>No payments recorded yet.</EmptyState>
          ) : (
            <ul className="-my-2 divide-y divide-border text-sm">
              {d.recentTransactions.map((t) => (
                <li key={t.id} className="flex items-center justify-between gap-3 py-2.5">
                  <Link href={`/admin/appointments/${t.appointment.reference}`} className="min-w-0 hover:text-primary">
                    <span className="block truncate">{customerDisplayName(t.appointment)}</span>
                    <span className="font-mono text-xs text-muted-foreground">
                      {t.receiptNumber} · {t.method} · {t.paidAt ? formatInShopTz(t.paidAt, "d MMM HH:mm") : "—"}
                    </span>
                  </Link>
                  <span className="flex shrink-0 items-center gap-2">
                    {t.status !== "PAID" && <PaymentStatusBadge status={t.status} />}
                    <span className="tabular-nums">{formatRupiah(t.total)}</span>
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>

      <div className="mt-6 grid grid-cols-1 gap-6 xl:grid-cols-2">
        <Panel title="Popular services" description="Bookings in the last 30 days">
          {d.popularServices.length === 0 ? (
            <EmptyState>No bookings in the last 30 days.</EmptyState>
          ) : (
            <RankBars data={d.popularServices.map((s) => ({ label: s.name, value: s.count }))} format="count" valueLabel="Bookings" />
          )}
        </Panel>

        <Panel title="Barber performance" description="Last 30 days">
          <div className="-mx-5 -my-5 overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="text-left text-xs text-muted-foreground">
                <tr className="border-b border-border">
                  <th className="px-5 py-3 font-normal">Barber</th>
                  <th className="px-3 py-3 text-right font-normal">Completed</th>
                  <th className="px-3 py-3 text-right font-normal">No-show</th>
                  <th className="px-3 py-3 text-right font-normal">Service value</th>
                  <th className="px-5 py-3 text-right font-normal">Rating</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {d.barberPerformance.map((b) => (
                  <tr key={b.id}>
                    <td className="px-5 py-3">
                      <Link href={`/admin/barbers/${b.id}`} className="hover:text-primary">
                        {b.name}
                      </Link>
                      {!b.isActive && <span className="ml-2 text-xs text-muted-foreground">(inactive)</span>}
                    </td>
                    <td className="px-3 py-3 text-right tabular-nums">{b.completed}</td>
                    <td className="px-3 py-3 text-right tabular-nums">{b.noShow}</td>
                    <td className="px-3 py-3 text-right tabular-nums">{formatRupiah(b.revenue)}</td>
                    <td className="px-5 py-3 text-right tabular-nums">
                      <span className="inline-flex items-center gap-1">
                        <Star className="size-3 fill-primary text-primary" aria-hidden />
                        {b.rating ? b.rating.toFixed(1) : "—"}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Panel>
      </div>
    </>
  );
}

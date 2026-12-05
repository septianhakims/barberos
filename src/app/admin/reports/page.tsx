import type { Metadata } from "next";
import Link from "next/link";
import { PageTitle } from "@/components/dashboard/dashboard-shell";
import { EmptyState, FilterBar, FilterInput, Panel, StatGrid, param, withParams } from "@/components/dashboard/ui";
import { RankBars, TrendChart } from "@/components/dashboard/charts";
import { APPOINTMENT_STATUS_LABEL } from "@/components/appointments/status-badge";
import { requireRole } from "@/server/auth/guards";
import { getReport } from "@/server/queries/admin";
import { ADMIN_ROLES } from "@/lib/roles";
import { formatRupiah } from "@/lib/format";
import { addShopDays, toShopDate } from "@/lib/time";
import { shopDateSchema } from "@/lib/validation/booking";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Reports" };

const PRESETS = [7, 30, 90] as const;
const MAX_RANGE_DAYS = 366;

const shortDate = (d: string) => {
  const [, m, day] = d.split("-");
  return `${Number(day)}/${Number(m)}`;
};
const pct = (n: number, total: number) => (total ? `${Math.round((n / total) * 100)}%` : "—");

/** PRD §4.10: revenue, barber performance, popular services, appointment outcomes. */
export default async function AdminReportsPage({ searchParams }: PageProps<"/admin/reports">) {
  await requireRole(ADMIN_ROLES);
  const sp = await searchParams;
  const today = toShopDate(new Date());
  let from = shopDateSchema.safeParse(param(sp, "from")).data ?? addShopDays(today, -29);
  let to = shopDateSchema.safeParse(param(sp, "to")).data ?? today;
  if (from > to) [from, to] = [to, from];
  if (from < addShopDays(to, -(MAX_RANGE_DAYS - 1))) from = addShopDays(to, -(MAX_RANGE_DAYS - 1));

  const r = await getReport(from, to);
  const t = r.totals;
  const activePreset = to === today ? PRESETS.find((n) => addShopDays(today, -(n - 1)) === from) : undefined;

  return (
    <>
      <PageTitle title="Reports" description={`${from} → ${to} · net revenue after refunds`} />

      <div className="mb-4 flex flex-wrap gap-2">
        {PRESETS.map((n) => (
          <Link
            key={n}
            href={withParams("/admin/reports", { from: addShopDays(today, -(n - 1)), to: today })}
            aria-current={activePreset === n ? "page" : undefined}
            className={cn(
              "rounded-md border px-3 py-1.5 text-sm",
              activePreset === n ? "border-primary bg-primary text-primary-foreground" : "border-border hover:border-primary/50",
            )}
          >
            Last {n} days
          </Link>
        ))}
      </div>
      <FilterBar resetHref="/admin/reports">
        <FilterInput label="From" type="date" name="from" defaultValue={from} />
        <FilterInput label="To" type="date" name="to" defaultValue={to} max={today} />
      </FilterBar>

      <StatGrid
        className="mb-6"
        items={[
          { label: "Net revenue", value: formatRupiah(t.net), hint: t.refunds ? `${formatRupiah(t.refunds)} refunded` : undefined },
          { label: "Transactions", value: String(t.transactions), hint: `Avg ${formatRupiah(t.averageTicket)}` },
          { label: "Appointments", value: String(t.appointments), hint: `${t.completed} completed (${pct(t.completed, t.appointments)})` },
          { label: "New customers", value: String(t.newCustomers) },
        ]}
      />

      <div className="space-y-6">
        <Panel title="Daily revenue" description="Net of refunds, by payment date">
          {t.transactions === 0 ? (
            <EmptyState>No payments in this period.</EmptyState>
          ) : (
            <>
              <TrendChart data={r.daily.map((d) => ({ label: shortDate(d.date), value: d.revenue }))} format="rupiah" valueLabel="Revenue" />
              <TableView caption="Daily revenue">
                <thead>
                  <tr>
                    <th>Date</th>
                    <th className="text-right">Transactions</th>
                    <th className="text-right">Revenue</th>
                  </tr>
                </thead>
                <tbody>
                  {r.daily.map((d) => (
                    <tr key={d.date}>
                      <td>{d.date}</td>
                      <td className="text-right">{d.transactions}</td>
                      <td className="text-right">{formatRupiah(d.revenue)}</td>
                    </tr>
                  ))}
                </tbody>
              </TableView>
            </>
          )}
        </Panel>

        <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
          <Panel title="Revenue by barber">
            {r.byBarber.length === 0 ? (
              <EmptyState>No payments yet.</EmptyState>
            ) : (
              <>
                <RankBars data={r.byBarber.map((b) => ({ label: b.name, value: b.revenue }))} format="rupiah" valueLabel="Revenue" />
                <TableView caption="Revenue by barber">
                  <thead>
                    <tr>
                      <th>Barber</th>
                      <th className="text-right">Transactions</th>
                      <th className="text-right">Revenue</th>
                    </tr>
                  </thead>
                  <tbody>
                    {r.byBarber.map((b) => (
                      <tr key={b.name}>
                        <td>{b.name}</td>
                        <td className="text-right">{b.transactions}</td>
                        <td className="text-right">{formatRupiah(b.revenue)}</td>
                      </tr>
                    ))}
                  </tbody>
                </TableView>
              </>
            )}
          </Panel>

          <Panel title="Popular services" description="Completed appointments, by revenue">
            {r.byService.length === 0 ? (
              <EmptyState>No completed services yet.</EmptyState>
            ) : (
              <>
                <RankBars data={r.byService.map((s) => ({ label: s.name, value: s.count }))} format="count" valueLabel="Times booked" />
                <TableView caption="Popular services">
                  <thead>
                    <tr>
                      <th>Service</th>
                      <th className="text-right">Count</th>
                      <th className="text-right">Revenue</th>
                    </tr>
                  </thead>
                  <tbody>
                    {r.byService.map((s) => (
                      <tr key={s.name}>
                        <td>{s.name}</td>
                        <td className="text-right">{s.count}</td>
                        <td className="text-right">{formatRupiah(s.revenue)}</td>
                      </tr>
                    ))}
                  </tbody>
                </TableView>
              </>
            )}
          </Panel>
        </div>

        <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
          <Panel title="Payment methods">
            <StatGrid
              items={(["CASH", "QRIS"] as const).map((m) => {
                const revenue = r.byMethod.find((x) => x.method === m)?.revenue ?? 0;
                return { label: m === "CASH" ? "Cash" : "QRIS", value: formatRupiah(revenue), hint: `${pct(revenue, t.net)} of net` };
              })}
            />
          </Panel>

          <Panel title="Appointment outcomes" description="By appointment date">
            {r.byStatus.length === 0 ? (
              <EmptyState>No appointments in this period.</EmptyState>
            ) : (
              <table className="w-full text-sm">
                <tbody className="divide-y divide-border">
                  {[...r.byStatus]
                    .sort((a, b) => b.count - a.count)
                    .map((s) => (
                      <tr key={s.status}>
                        <td className="py-2">{APPOINTMENT_STATUS_LABEL[s.status]}</td>
                        <td className="py-2 text-right tabular-nums">{s.count}</td>
                        <td className="w-16 py-2 text-right text-muted-foreground tabular-nums">{pct(s.count, t.appointments)}</td>
                      </tr>
                    ))}
                </tbody>
              </table>
            )}
          </Panel>
        </div>
      </div>
    </>
  );
}

/** Accessible table view behind every chart (dataviz rule). */
function TableView({ caption, children }: { caption: string; children: React.ReactNode }) {
  return (
    <details className="mt-4 text-sm">
      <summary className="cursor-pointer text-xs text-muted-foreground hover:text-foreground">Show as table</summary>
      <div className="mt-3 max-h-80 overflow-auto">
        <table className="w-full tabular-nums [&_td]:py-1.5 [&_th]:pb-2 [&_th]:text-xs [&_th]:font-normal [&_th]:text-muted-foreground [&_tr]:border-b [&_tr]:border-border">
          <caption className="sr-only">{caption}</caption>
          {children}
        </table>
      </div>
    </details>
  );
}

import type { Metadata } from "next";
import Link from "next/link";
import { z } from "zod";
import { PageTitle } from "@/components/dashboard/dashboard-shell";
import {
  EmptyState,
  FilterBar,
  FilterInput,
  NativeSelect,
  Pagination,
  StatGrid,
  pageParam,
  param,
  withParams,
} from "@/components/dashboard/ui";
import { PaymentStatusBadge, PAYMENT_STATUS_LABEL } from "@/components/appointments/status-badge";
import { requireRole } from "@/server/auth/guards";
import { customerDisplayName, listTransactions } from "@/server/queries/admin";
import { ADMIN_ROLES } from "@/lib/roles";
import { formatInShopTz, formatRupiah } from "@/lib/format";
import { addShopDays, toShopDate } from "@/lib/time";
import { shopDateSchema } from "@/lib/validation/booking";

export const metadata: Metadata = { title: "Transactions" };

const STATUSES = ["UNPAID", "PAID", "REFUNDED", "VOID"] as const;

/** PRD §4.9: payment records with receipts. Defaults to the last 7 days. */
export default async function AdminTransactionsPage({ searchParams }: PageProps<"/admin/transactions">) {
  await requireRole(ADMIN_ROLES);
  const sp = await searchParams;
  const today = toShopDate(new Date());
  let from = shopDateSchema.safeParse(param(sp, "from")).data ?? addShopDays(today, -6);
  let to = shopDateSchema.safeParse(param(sp, "to")).data ?? today;
  if (from > to) [from, to] = [to, from];
  const status = z.enum(STATUSES).safeParse(param(sp, "status")).data ?? null;
  const method = z.enum(["CASH", "QRIS"]).safeParse(param(sp, "method")).data ?? null;
  const q = param(sp, "q")?.slice(0, 100) ?? "";
  const page = pageParam(sp);

  const { rows, total, pages, summary } = await listTransactions({ from, to, status, method, q, page });
  const keep = { from, to, status, method, q };

  return (
    <>
      <PageTitle
        title="Transactions"
        description={`${formatInShopTz(new Date(`${from}T12:00:00+07:00`), "d MMM yyyy")} – ${formatInShopTz(new Date(`${to}T12:00:00+07:00`), "d MMM yyyy")}`}
      />
      <FilterBar resetHref="/admin/transactions">
        <FilterInput label="From" type="date" name="from" defaultValue={from} />
        <FilterInput label="To" type="date" name="to" defaultValue={to} />
        <NativeSelect label="Status" name="status" defaultValue={status ?? ""}>
          <option value="">Any status</option>
          {STATUSES.map((s) => (
            <option key={s} value={s}>
              {PAYMENT_STATUS_LABEL[s]}
            </option>
          ))}
        </NativeSelect>
        <NativeSelect label="Method" name="method" defaultValue={method ?? ""}>
          <option value="">Any method</option>
          <option value="CASH">Cash</option>
          <option value="QRIS">QRIS</option>
        </NativeSelect>
        <FilterInput label="Search" name="q" defaultValue={q} placeholder="Receipt, booking, name" className="w-56" />
      </FilterBar>

      <StatGrid
        className="mb-6"
        items={[
          { label: "Net revenue", value: formatRupiah(summary.net), hint: `${summary.paidCount} paid` },
          { label: "Refunds", value: formatRupiah(summary.refunds) },
          { label: "Open bills", value: String(summary.unpaidCount), hint: formatRupiah(summary.unpaidTotal) },
          { label: "Records", value: String(total) },
        ]}
      />

      {rows.length === 0 ? (
        <EmptyState>No transactions in this period.</EmptyState>
      ) : (
        <div className="overflow-x-auto rounded-lg border border-border bg-card">
          <table className="w-full min-w-[820px] text-sm">
            <thead className="text-left text-xs text-muted-foreground">
              <tr className="border-b border-border">
                <th className="px-4 py-3 font-normal">Receipt</th>
                <th className="px-4 py-3 font-normal">Customer</th>
                <th className="px-4 py-3 font-normal">Barber</th>
                <th className="px-4 py-3 font-normal">Method</th>
                <th className="px-4 py-3 font-normal">Status</th>
                <th className="px-4 py-3 font-normal">Paid</th>
                <th className="px-4 py-3 text-right font-normal">Total</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {rows.map((t) => (
                <tr key={t.id} className="hover:bg-muted/30">
                  <td className="px-4 py-3">
                    <Link
                      href={t.status === "PAID" || t.status === "REFUNDED" ? `/admin/transactions/${t.receiptNumber}` : `/admin/appointments/${t.appointment.reference}`}
                      className="font-mono hover:text-primary"
                    >
                      {t.receiptNumber}
                    </Link>
                    <Link href={`/admin/appointments/${t.appointment.reference}`} className="block font-mono text-xs text-muted-foreground hover:text-foreground">
                      {t.appointment.reference}
                    </Link>
                  </td>
                  <td className="px-4 py-3">{customerDisplayName(t.appointment)}</td>
                  <td className="px-4 py-3 text-muted-foreground">{t.appointment.barber.user.name}</td>
                  <td className="px-4 py-3">{t.method ?? "—"}</td>
                  <td className="px-4 py-3">
                    <PaymentStatusBadge status={t.status} />
                  </td>
                  <td className="px-4 py-3 text-muted-foreground">{t.paidAt ? formatInShopTz(t.paidAt, "d MMM HH:mm") : "—"}</td>
                  <td className="px-4 py-3 text-right tabular-nums">
                    {formatRupiah(t.total)}
                    {t.discount > 0 && <span className="block text-xs text-muted-foreground">− {formatRupiah(t.discount)} disc.</span>}
                    {t.refundedAmount > 0 && <span className="block text-xs text-muted-foreground">− {formatRupiah(t.refundedAmount)} refunded</span>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <Pagination page={page} pages={pages} total={total} hrefFor={(p) => withParams("/admin/transactions", { ...keep, page: p })} />
    </>
  );
}

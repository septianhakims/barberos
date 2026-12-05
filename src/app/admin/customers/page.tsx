import type { Metadata } from "next";
import Link from "next/link";
import { PageTitle } from "@/components/dashboard/dashboard-shell";
import { EmptyState, FilterBar, FilterInput, Pagination, pageParam, param, withParams } from "@/components/dashboard/ui";
import { requireRole } from "@/server/auth/guards";
import { listCustomers } from "@/server/queries/admin";
import { ADMIN_ROLES } from "@/lib/roles";
import { formatInShopTz, formatRupiah } from "@/lib/format";

export const metadata: Metadata = { title: "Customers" };

/** PRD §4.8: search and view customer records. */
export default async function AdminCustomersPage({ searchParams }: PageProps<"/admin/customers">) {
  await requireRole(ADMIN_ROLES);
  const sp = await searchParams;
  const q = param(sp, "q")?.slice(0, 100) ?? "";
  const page = pageParam(sp);
  const { rows, total, pages } = await listCustomers({ q, page });

  return (
    <>
      <PageTitle title="Customers" description={`${total.toLocaleString("id-ID")} customer accounts`} />
      <FilterBar resetHref="/admin/customers">
        <FilterInput label="Search" name="q" defaultValue={q} placeholder="Name, email or phone" className="w-72" />
      </FilterBar>
      {rows.length === 0 ? (
        <EmptyState>No customers match “{q}”.</EmptyState>
      ) : (
        <div className="overflow-x-auto rounded-lg border border-border bg-card">
          <table className="w-full min-w-[720px] text-sm">
            <thead className="text-left text-xs text-muted-foreground">
              <tr className="border-b border-border">
                <th className="px-4 py-3 font-normal">Customer</th>
                <th className="px-4 py-3 font-normal">Phone</th>
                <th className="px-4 py-3 text-right font-normal">Visits</th>
                <th className="px-4 py-3 text-right font-normal">Total spent</th>
                <th className="px-4 py-3 font-normal">Last visit</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {rows.map((c) => (
                <tr key={c.id} className="hover:bg-muted/30">
                  <td className="px-4 py-3">
                    <Link href={`/admin/customers/${c.id}`} className="hover:text-primary">
                      {c.name}
                      {!c.isActive && <span className="ml-2 text-xs text-muted-foreground">(inactive)</span>}
                      <span className="block text-xs text-muted-foreground">{c.email}</span>
                    </Link>
                  </td>
                  <td className="px-4 py-3 text-muted-foreground">{c.phone ?? "—"}</td>
                  <td className="px-4 py-3 text-right tabular-nums">{c.visits}</td>
                  <td className="px-4 py-3 text-right tabular-nums">{formatRupiah(c.spent)}</td>
                  <td className="px-4 py-3 text-muted-foreground">{c.lastVisit ? formatInShopTz(c.lastVisit, "d MMM yyyy") : "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <Pagination page={page} pages={pages} total={total} hrefFor={(p) => withParams("/admin/customers", { q, page: p })} />
    </>
  );
}

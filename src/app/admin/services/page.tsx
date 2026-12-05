import type { Metadata } from "next";
import { PageTitle } from "@/components/dashboard/dashboard-shell";
import { EmptyState, Panel } from "@/components/dashboard/ui";
import { CategoryForm, ServiceDialog } from "@/components/dashboard/catalog-forms";
import { requireRole } from "@/server/auth/guards";
import { listServicesAdmin } from "@/server/queries/admin";
import { ADMIN_ROLES } from "@/lib/roles";
import { formatDuration, formatRupiah } from "@/lib/format";

export const metadata: Metadata = { title: "Services" };

/** Service catalog (PRD §4.7): create, edit, activate and deactivate. Changes are audited. */
export default async function AdminServicesPage() {
  await requireRole(ADMIN_ROLES);
  const { services, categories } = await listServicesAdmin();
  const nextSortOrder = Math.max(0, ...services.map((s) => s.sortOrder)) + 1;

  return (
    <>
      <PageTitle
        title="Services"
        description={`${services.filter((s) => s.isActive).length} active · ${services.filter((s) => !s.isActive).length} inactive`}
        actions={<ServiceDialog categories={categories} nextSortOrder={nextSortOrder} />}
      />
      {services.length === 0 ? (
        <EmptyState>No services yet. Create the first one to open online booking.</EmptyState>
      ) : (
        <div className="overflow-x-auto rounded-lg border border-border bg-card">
          <table className="w-full min-w-[760px] text-sm">
            <thead className="text-left text-xs text-muted-foreground">
              <tr className="border-b border-border">
                <th className="px-4 py-3 font-normal">Service</th>
                <th className="px-4 py-3 font-normal">Category</th>
                <th className="px-4 py-3 text-right font-normal">Duration</th>
                <th className="px-4 py-3 text-right font-normal">Price</th>
                <th className="px-4 py-3 text-right font-normal">Barbers</th>
                <th className="px-4 py-3 text-right font-normal">Bookings</th>
                <th className="px-4 py-3 font-normal">Status</th>
                <th className="px-4 py-3" />
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {services.map((s) => (
                <tr key={s.id} className={s.isActive ? undefined : "text-muted-foreground"}>
                  <td className="px-4 py-3">
                    {s.name}
                    {s.isFeatured && <span className="ml-2 text-[0.65rem] tracking-widest text-primary uppercase">Signature</span>}
                  </td>
                  <td className="px-4 py-3 text-muted-foreground">{s.category?.name ?? "—"}</td>
                  <td className="px-4 py-3 text-right tabular-nums">{formatDuration(s.durationMinutes)}</td>
                  <td className="px-4 py-3 text-right tabular-nums">{formatRupiah(s.price)}</td>
                  <td className="px-4 py-3 text-right tabular-nums">{s._count.barbers}</td>
                  <td className="px-4 py-3 text-right tabular-nums">{s.bookings}</td>
                  <td className="px-4 py-3">
                    <span className={s.isActive ? "text-success" : "text-muted-foreground"}>{s.isActive ? "Active" : "Inactive"}</span>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <ServiceDialog service={s} categories={categories} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <Panel title="Categories" className="mt-6" description={categories.map((c) => c.name).join(" · ") || "None yet"}>
        <CategoryForm />
      </Panel>
    </>
  );
}

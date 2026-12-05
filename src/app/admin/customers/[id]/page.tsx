import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Mail, Phone } from "lucide-react";
import { PageTitle } from "@/components/dashboard/dashboard-shell";
import { EmptyState, Panel, StatGrid } from "@/components/dashboard/ui";
import { CustomerNotes } from "@/components/dashboard/customer-notes";
import { AppointmentStatusBadge, PaymentStatusBadge } from "@/components/appointments/status-badge";
import { requireRole } from "@/server/auth/guards";
import { getCustomerAdmin } from "@/server/queries/admin";
import { ADMIN_ROLES } from "@/lib/roles";
import { formatInShopTz, formatRupiah } from "@/lib/format";
import { telHref } from "@/lib/hours";

export const metadata: Metadata = { title: "Customer" };

/** PRD §4.8 customer profile: contact, visit count, transaction total, history, notes. */
export default async function AdminCustomerPage({ params }: PageProps<"/admin/customers/[id]">) {
  await requireRole(ADMIN_ROLES);
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const c = await getCustomerAdmin(id);
  if (!c) notFound();

  return (
    <>
      <Link href="/admin/customers" className="mb-4 inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" /> Customers
      </Link>
      <PageTitle
        title={c.name}
        description={
          <span className="flex flex-wrap gap-x-4 gap-y-1">
            <span className="inline-flex items-center gap-1.5">
              <Mail className="size-3.5" /> {c.email}
            </span>
            {c.phone && (
              <a href={telHref(c.phone)} className="inline-flex items-center gap-1.5 hover:text-foreground">
                <Phone className="size-3.5" /> {c.phone}
              </a>
            )}
            <span>Member since {formatInShopTz(c.createdAt, "MMM yyyy")}</span>
            {!c.isActive && <span className="text-destructive">Account inactive</span>}
          </span>
        }
      />
      <StatGrid
        items={[
          { label: "Visits", value: String(c.visits) },
          { label: "Total spent", value: formatRupiah(c.spent), hint: "Paid, net of refunds" },
          { label: "No-shows", value: String(c.noShows) },
          { label: "Last sign-in", value: c.lastLoginAt ? formatInShopTz(c.lastLoginAt, "d MMM") : "—" },
        ]}
      />
      <div className="mt-6 grid grid-cols-1 gap-6 xl:grid-cols-[3fr_2fr]">
        <Panel title="Appointment history" description={c.appointments.length >= 50 ? "Latest 50" : undefined}>
          {c.appointments.length === 0 ? (
            <EmptyState>No appointments yet.</EmptyState>
          ) : (
            <ul className="-my-2 divide-y divide-border text-sm">
              {c.appointments.map((a) => (
                <li key={a.id}>
                  <Link href={`/admin/appointments/${a.reference}`} className="flex flex-wrap items-center gap-x-4 gap-y-1 py-2.5 hover:text-primary">
                    <span className="w-32 text-muted-foreground tabular-nums">{formatInShopTz(a.startAt, "d MMM yyyy HH:mm")}</span>
                    <span className="min-w-0 flex-1 truncate">
                      {a.items.map((i) => i.serviceName).join(" + ")}
                      <span className="ml-2 text-muted-foreground">· {a.barber.user.name}</span>
                    </span>
                    <AppointmentStatusBadge status={a.status} />
                    {a.transaction?.status === "PAID" && <PaymentStatusBadge status="PAID" />}
                    <span className="w-24 text-right tabular-nums">{formatRupiah(a.totalPrice)}</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Panel>
        <Panel title="Service notes" description="Visible to staff only.">
          <CustomerNotes customerId={c.id} notes={c.notesAboutMe} canDelete />
        </Panel>
      </div>
    </>
  );
}

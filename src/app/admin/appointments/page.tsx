import type { Metadata } from "next";
import Link from "next/link";
import { CalendarPlus, ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PageTitle } from "@/components/dashboard/dashboard-shell";
import { EmptyState, FilterBar, FilterInput, NativeSelect, Pagination, pageParam, param, withParams } from "@/components/dashboard/ui";
import { AppointmentStatusBadge, APPOINTMENT_STATUS_LABEL, PaymentStatusBadge } from "@/components/appointments/status-badge";
import { requireRole } from "@/server/auth/guards";
import { customerDisplayName, getBarberFilterOptions, listAppointments } from "@/server/queries/admin";
import { ADMIN_ROLES } from "@/lib/roles";
import { formatInShopTz, formatRupiah, formatShopDateLabel } from "@/lib/format";
import { addShopDays, toShopDate } from "@/lib/time";
import { shopDateSchema } from "@/lib/validation/booking";
import { STATUS_VALUES } from "@/lib/validation/admin";
import { z } from "zod";

export const metadata: Metadata = { title: "Appointments" };

/**
 * All appointments (PRD §4.6). Defaults to today's schedule; `date=all` lists
 * every date, newest first.
 */
export default async function AdminAppointmentsPage({ searchParams }: PageProps<"/admin/appointments">) {
  await requireRole(ADMIN_ROLES);
  const sp = await searchParams;
  const today = toShopDate(new Date());
  const rawDate = param(sp, "date");
  const date = rawDate === "all" ? null : (shopDateSchema.safeParse(rawDate).data ?? today);
  const barberId = z.uuid().safeParse(param(sp, "barber")).data ?? null;
  const status = z.enum(STATUS_VALUES).safeParse(param(sp, "status")).data ?? null;
  const q = param(sp, "q")?.slice(0, 100) ?? "";
  const page = pageParam(sp);

  const [{ rows, total, pages }, barbers] = await Promise.all([
    listAppointments({ date, barberId, status, q, page }),
    getBarberFilterOptions(),
  ]);
  const keep = { date: date ?? "all", barber: barberId, status, q };

  return (
    <>
      <PageTitle
        title="Appointments"
        description={date ? formatShopDateLabel(date, today, "EEEE, d MMMM yyyy") : "All dates"}
        actions={
          <Button asChild>
            <Link href="/admin/appointments/new">
              <CalendarPlus /> New walk-in
            </Link>
          </Button>
        }
      />

      {date && (
        <div className="mb-4 flex items-center gap-2">
          <Button asChild variant="outline" size="icon" aria-label="Previous day">
            <Link href={withParams("/admin/appointments", { ...keep, date: addShopDays(date, -1) })}>
              <ChevronLeft />
            </Link>
          </Button>
          <Button asChild variant="outline" size="sm">
            <Link href={withParams("/admin/appointments", { ...keep, date: today })}>Today</Link>
          </Button>
          <Button asChild variant="outline" size="icon" aria-label="Next day">
            <Link href={withParams("/admin/appointments", { ...keep, date: addShopDays(date, 1) })}>
              <ChevronRight />
            </Link>
          </Button>
          <Button asChild variant="ghost" size="sm">
            <Link href={withParams("/admin/appointments", { ...keep, date: "all" })}>All dates</Link>
          </Button>
        </div>
      )}

      <FilterBar resetHref="/admin/appointments">
        <FilterInput label="Date" type="date" name="date" defaultValue={date ?? ""} />
        <NativeSelect label="Barber" name="barber" defaultValue={barberId ?? ""}>
          <option value="">All barbers</option>
          {barbers.map((b) => (
            <option key={b.id} value={b.id}>
              {b.name}
            </option>
          ))}
        </NativeSelect>
        <NativeSelect label="Status" name="status" defaultValue={status ?? ""}>
          <option value="">Any status</option>
          {STATUS_VALUES.map((s) => (
            <option key={s} value={s}>
              {APPOINTMENT_STATUS_LABEL[s]}
            </option>
          ))}
        </NativeSelect>
        <FilterInput label="Search" name="q" defaultValue={q} placeholder="Reference, name, email, phone" className="w-64" />
      </FilterBar>

      {rows.length === 0 ? (
        <EmptyState>No appointments match these filters.</EmptyState>
      ) : (
        <div className="overflow-x-auto rounded-lg border border-border bg-card">
          <table className="w-full min-w-[760px] text-sm">
            <thead className="text-left text-xs text-muted-foreground">
              <tr className="border-b border-border">
                <th className="px-4 py-3 font-normal">When</th>
                <th className="px-4 py-3 font-normal">Customer</th>
                <th className="px-4 py-3 font-normal">Services</th>
                <th className="px-4 py-3 font-normal">Barber</th>
                <th className="px-4 py-3 font-normal">Status</th>
                <th className="px-4 py-3 text-right font-normal">Total</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {rows.map((a) => (
                <tr key={a.id} className="hover:bg-muted/30">
                  <td className="px-4 py-3 whitespace-nowrap">
                    <Link href={`/admin/appointments/${a.reference}`} className="hover:text-primary">
                      <span className="font-mono tabular-nums">
                        {date ? "" : `${formatInShopTz(a.startAt, "d MMM")} · `}
                        {formatInShopTz(a.startAt, "HH:mm")}–{formatInShopTz(a.endAt, "HH:mm")}
                      </span>
                      <span className="block font-mono text-xs text-muted-foreground">{a.reference}</span>
                    </Link>
                  </td>
                  <td className="px-4 py-3">
                    {customerDisplayName(a)}
                    {a.source !== "ONLINE" && (
                      <span className="ml-2 text-xs text-muted-foreground">{a.source === "WALK_IN" ? "walk-in" : "by staff"}</span>
                    )}
                  </td>
                  <td className="px-4 py-3 text-muted-foreground">{a.items.map((i) => i.serviceName).join(" + ")}</td>
                  <td className="px-4 py-3">{a.barber.user.name}</td>
                  <td className="px-4 py-3">
                    <div className="flex flex-wrap gap-1.5">
                      <AppointmentStatusBadge status={a.status} />
                      {a.transaction && a.transaction.status !== "UNPAID" && <PaymentStatusBadge status={a.transaction.status} />}
                    </div>
                  </td>
                  <td className="px-4 py-3 text-right tabular-nums">{formatRupiah(a.totalPrice)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <Pagination page={page} pages={pages} total={total} hrefFor={(p) => withParams("/admin/appointments", { ...keep, page: p })} />
    </>
  );
}

import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { UserPlus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PageTitle } from "@/components/dashboard/dashboard-shell";
import { EmptyState } from "@/components/dashboard/ui";
import { requireRole } from "@/server/auth/guards";
import { listBarbersAdmin } from "@/server/queries/admin";
import { ADMIN_ROLES } from "@/lib/roles";
import { WEEKDAYS } from "@/lib/hours";

export const metadata: Metadata = { title: "Barbers" };

export default async function AdminBarbersPage() {
  await requireRole(ADMIN_ROLES);
  const barbers = await listBarbersAdmin();

  return (
    <>
      <PageTitle
        title="Barbers"
        description="Profiles, services, weekly shifts, breaks and time off."
        actions={
          <Button asChild>
            <Link href="/admin/barbers/new">
              <UserPlus /> New barber
            </Link>
          </Button>
        }
      />
      {barbers.length === 0 ? (
        <EmptyState>No barbers yet.</EmptyState>
      ) : (
        <ul className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {barbers.map((b) => {
            const days = [1, 2, 3, 4, 5, 6, 0].filter((d) => b.schedules.some((s) => s.dayOfWeek === d));
            return (
              <li key={b.id}>
                <Link
                  href={`/admin/barbers/${b.id}`}
                  className="flex h-full gap-4 rounded-lg border border-border bg-card p-5 transition-colors hover:border-primary/50"
                >
                  {b.photoUrl ? (
                    <Image src={b.photoUrl} alt="" width={56} height={56} className="size-14 shrink-0 rounded-full object-cover" />
                  ) : (
                    <span className="grid size-14 shrink-0 place-items-center rounded-full bg-muted font-display text-xl">{b.user.name[0]}</span>
                  )}
                  <span className="min-w-0 flex-1 text-sm">
                    <span className="flex items-center gap-2">
                      <span className="truncate text-base text-foreground">{b.user.name}</span>
                      {!b.isActive && <span className="rounded border border-border px-1.5 text-[0.65rem] text-muted-foreground uppercase">Inactive</span>}
                    </span>
                    <span className="block text-muted-foreground">{b.title}</span>
                    <span className="mt-2 block text-xs text-muted-foreground">
                      {days.length ? days.map((d) => WEEKDAYS[d].slice(0, 3)).join(" · ") : "No shifts set"}
                    </span>
                    <span className="mt-1 block text-xs text-muted-foreground">
                      {b._count.services} services · {b.upcoming} upcoming bookings
                    </span>
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}

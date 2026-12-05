import type { Metadata } from "next";
import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { AppointmentCard } from "@/components/account/appointment-card";
import { requireRole } from "@/server/auth/guards";
import { getAppointmentHistory } from "@/server/queries/customer";

export const metadata: Metadata = { title: "Booking history", robots: { index: false } };

export default async function AccountHistoryPage({ searchParams }: PageProps<"/account/history">) {
  const user = await requireRole(["CUSTOMER"]);
  const { page: pageParam } = await searchParams;
  const requested = Number(typeof pageParam === "string" ? pageParam : 1);
  const page = Number.isInteger(requested) && requested > 0 ? requested : 1;
  const { rows, total, pages } = await getAppointmentHistory(user.id, page);

  return (
    <section aria-labelledby="history-heading">
      <div className="flex items-end justify-between">
        <h2 id="history-heading" className="font-display text-3xl">
          Booking history
        </h2>
        <p className="text-sm text-muted-foreground">{total} appointments</p>
      </div>
      {rows.length > 0 ? (
        <ul className="mt-6 space-y-3">
          {rows.map((a) => (
            <li key={a.id}>
              <AppointmentCard appointment={a} />
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-6 border border-dashed border-border p-10 text-center text-muted-foreground">
          Past appointments will appear here.
        </p>
      )}
      {pages > 1 && (
        <nav aria-label="Pagination" className="mt-8 flex items-center justify-between">
          <Button asChild variant="outline" size="sm" className={page <= 1 ? "pointer-events-none opacity-40" : ""}>
            <Link href={`/account/history?page=${page - 1}`} aria-disabled={page <= 1} tabIndex={page <= 1 ? -1 : undefined}>
              <ChevronLeft /> Newer
            </Link>
          </Button>
          <span className="text-sm text-muted-foreground">
            Page {page} of {pages}
          </span>
          <Button asChild variant="outline" size="sm" className={page >= pages ? "pointer-events-none opacity-40" : ""}>
            <Link href={`/account/history?page=${page + 1}`} aria-disabled={page >= pages} tabIndex={page >= pages ? -1 : undefined}>
              Older <ChevronRight />
            </Link>
          </Button>
        </nav>
      )}
    </section>
  );
}

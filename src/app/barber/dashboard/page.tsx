import type { Metadata } from "next";
import Link from "next/link";
import { PageTitle } from "@/components/dashboard/dashboard-shell";
import { EmptyState, Panel, StatGrid } from "@/components/dashboard/ui";
import { StatusActions } from "@/components/dashboard/status-actions";
import { AppointmentStatusBadge } from "@/components/appointments/status-badge";
import { BarberAppointmentRow, NoBarberProfile } from "@/components/barber/barber-ui";
import { requireRole } from "@/server/auth/guards";
import { getBarberForUser, getBarberToday, toBarberListItem } from "@/server/queries/barber";
import { allowedNextStatuses } from "@/server/services/operations";
import { getBookingSettings } from "@/server/services/availability";
import { formatInShopTz } from "@/lib/format";

export const metadata: Metadata = { title: "Today" };

/** BAR-001/BAR-002: the barber's own day, with the current customer up front. */
export default async function BarberDashboardPage() {
  const user = await requireRole(["BARBER"]);
  const barber = await getBarberForUser(user.id);
  const greeting = `Good day, ${user.name.split(" ")[0]}`;
  if (!barber) {
    return (
      <>
        <PageTitle title={greeting} />
        <NoBarberProfile />
      </>
    );
  }

  const now = new Date();
  const [day, settings] = await Promise.all([getBarberToday(barber.id, now), getBookingSettings()]);
  const current = day.current;
  const allowed = current ? allowedNextStatuses({ id: user.id, role: user.role }, current, settings.noShowGraceMinutes, now) : [];

  return (
    <>
      <PageTitle
        title={greeting}
        description={`${formatInShopTz(now, "EEEE, d MMMM")} · ${day.today.length} appointment${day.today.length === 1 ? "" : "s"} today`}
      />

      <StatGrid
        className="mb-6"
        items={[
          { label: "Remaining today", value: String(day.remainingToday) },
          { label: "Completed today", value: String(day.completedToday) },
          { label: "Completed · 30 days", value: String(day.completedMonth) },
          {
            label: "Rating",
            value: day.rating.count ? day.rating.average.toFixed(1) : "—",
            hint: `${day.rating.count} review${day.rating.count === 1 ? "" : "s"}`,
          },
        ]}
      />

      {!barber.isActive && (
        <p className="mb-6 rounded-md border border-border p-3 text-sm text-muted-foreground">
          Your profile is inactive, so customers can&apos;t book you online.
        </p>
      )}

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[3fr_2fr]">
        <div className="space-y-6">
          <Panel title={current?.status === "IN_PROGRESS" ? "In the chair" : "Next up"}>
            {!current ? (
              <EmptyState>No one waiting. Enjoy the break.</EmptyState>
            ) : (
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <p className="font-display text-3xl">{toBarberListItem(current).customerName}</p>
                  <p className="mt-1 text-sm text-muted-foreground">
                    <span className="font-mono tabular-nums">
                      {formatInShopTz(current.startAt, "HH:mm")}–{formatInShopTz(current.endAt, "HH:mm")}
                    </span>{" "}
                    · {current.items.map((i) => i.serviceName).join(" + ")}
                  </p>
                  {current.customerNotes && <p className="mt-3 rounded-md bg-muted/40 p-3 text-sm">“{current.customerNotes}”</p>}
                  <div className="mt-3 flex items-center gap-3">
                    <AppointmentStatusBadge status={current.status} />
                    <Link href={`/barber/appointments/${current.reference}`} className="text-sm text-primary hover:underline">
                      Details & notes
                    </Link>
                  </div>
                </div>
                <StatusActions reference={current.reference} allowed={allowed} />
              </div>
            )}
          </Panel>

          <Panel title="Today">
            {day.today.length === 0 ? (
              <EmptyState>No appointments scheduled today.</EmptyState>
            ) : (
              <ul className="-mx-5 -my-2 divide-y divide-border">
                {day.today.map((a) => (
                  <BarberAppointmentRow key={a.id} a={toBarberListItem(a)} />
                ))}
              </ul>
            )}
          </Panel>
        </div>

        <Panel
          title="Coming up"
          actions={
            <Link href="/barber/appointments" className="text-sm text-muted-foreground hover:text-foreground">
              All
            </Link>
          }
        >
          {day.upcoming.length === 0 ? (
            <EmptyState>Nothing booked after today yet.</EmptyState>
          ) : (
            <ul className="-mx-5 -my-2 divide-y divide-border">
              {day.upcoming.map((a) => (
                <BarberAppointmentRow key={a.id} a={toBarberListItem(a)} showDate />
              ))}
            </ul>
          )}
        </Panel>
      </div>
    </>
  );
}

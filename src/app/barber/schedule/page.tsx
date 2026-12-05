import type { Metadata } from "next";
import { PageTitle } from "@/components/dashboard/dashboard-shell";
import { EmptyState, Panel } from "@/components/dashboard/ui";
import { NoBarberProfile } from "@/components/barber/barber-ui";
import { requireRole } from "@/server/auth/guards";
import { getBarberForUser } from "@/server/queries/barber";
import { getOperatingHours } from "@/server/queries/public";
import { formatInShopTz } from "@/lib/format";
import { minuteToHHmm } from "@/lib/time";

export const metadata: Metadata = { title: "My schedule" };

const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const WEEK_ORDER = [1, 2, 3, 4, 5, 6, 0];
const range = (a: number, b: number) => `${minuteToHHmm(a)}–${minuteToHHmm(b)}`;

/** BAR-004: read-only view of shifts, breaks and time off (edited by an admin). */
export default async function BarberSchedulePage() {
  const user = await requireRole(["BARBER"]);
  const barber = await getBarberForUser(user.id);
  if (!barber) {
    return (
      <>
        <PageTitle title="My schedule" />
        <NoBarberProfile />
      </>
    );
  }
  const hours = await getOperatingHours();

  return (
    <>
      <PageTitle title="My schedule" description="Ask an admin to change shifts, breaks or time off." />
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[3fr_2fr]">
        <Panel title="Weekly shifts" description="Bookable hours are your shift within shop opening hours.">
          <table className="w-full text-sm">
            <thead className="text-left text-xs text-muted-foreground">
              <tr>
                <th className="pb-2 font-normal">Day</th>
                <th className="pb-2 font-normal">Your shift</th>
                <th className="pb-2 font-normal">Shop open</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {WEEK_ORDER.map((dow) => {
                const shift = barber.schedules.find((s) => s.dayOfWeek === dow);
                const shop = hours.find((h) => h.dayOfWeek === dow);
                return (
                  <tr key={dow}>
                    <td className="py-2.5">{DAYS[dow]}</td>
                    <td className="py-2.5 font-mono tabular-nums">
                      {shift?.isActive ? range(shift.startMinute, shift.endMinute) : <span className="font-sans text-muted-foreground">Day off</span>}
                    </td>
                    <td className="py-2.5 font-mono text-muted-foreground tabular-nums">
                      {shop && !shop.isClosed ? range(shop.openMinute, shop.closeMinute) : <span className="font-sans">Closed</span>}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </Panel>

        <div className="space-y-6">
          <Panel title="Breaks">
            {barber.breaks.length === 0 ? (
              <EmptyState>No recurring breaks.</EmptyState>
            ) : (
              <ul className="-my-2 divide-y divide-border text-sm">
                {barber.breaks.map((b) => (
                  <li key={b.id} className="flex justify-between gap-4 py-2.5">
                    <span>
                      {b.dayOfWeek === null ? "Every day" : DAYS[b.dayOfWeek]}
                      {b.label && <span className="ml-2 text-xs text-muted-foreground">{b.label}</span>}
                    </span>
                    <span className="font-mono tabular-nums">{range(b.startMinute, b.endMinute)}</span>
                  </li>
                ))}
              </ul>
            )}
          </Panel>
          <Panel title="Upcoming time off">
            {barber.timeOff.length === 0 ? (
              <EmptyState>No time off planned.</EmptyState>
            ) : (
              <ul className="-my-2 divide-y divide-border text-sm">
                {barber.timeOff.map((t) => (
                  <li key={t.id} className="py-2.5">
                    <span className="font-mono tabular-nums">
                      {formatInShopTz(t.startAt, "d MMM HH:mm")} → {formatInShopTz(t.endAt, "d MMM HH:mm")}
                    </span>
                    {t.reason && <span className="block text-xs text-muted-foreground">{t.reason}</span>}
                  </li>
                ))}
              </ul>
            )}
          </Panel>
        </div>
      </div>
    </>
  );
}

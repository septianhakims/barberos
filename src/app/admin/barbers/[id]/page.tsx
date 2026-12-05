import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ExternalLink } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PageTitle } from "@/components/dashboard/dashboard-shell";
import { Panel } from "@/components/dashboard/ui";
import { FormAlert } from "@/components/forms/form-fields";
import {
  BarberActiveToggle,
  BarberProfileForm,
  BreakList,
  TimeOffList,
  WeeklyScheduleForm,
} from "@/components/dashboard/barber-forms";
import { requireRole } from "@/server/auth/guards";
import { getAllServicesBrief, getBarberAdmin } from "@/server/queries/admin";
import { ADMIN_ROLES } from "@/lib/roles";
import { WEEKDAYS } from "@/lib/hours";
import { formatInShopTz } from "@/lib/format";
import { minuteToHHmm, toShopDate } from "@/lib/time";

export const metadata: Metadata = { title: "Barber" };

export default async function AdminBarberPage({ params, searchParams }: PageProps<"/admin/barbers/[id]">) {
  await requireRole(ADMIN_ROLES);
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const [b, services] = await Promise.all([getBarberAdmin(id), getAllServicesBrief()]);
  if (!b) notFound();

  const days = [0, 1, 2, 3, 4, 5, 6].map((dow) => {
    const s = b.schedules.find((x) => x.dayOfWeek === dow);
    return {
      dayOfWeek: dow,
      isActive: s?.isActive ?? false,
      start: minuteToHHmm(s?.startMinute ?? 600),
      end: minuteToHHmm(s?.endMinute ?? 1260),
    };
  });

  return (
    <>
      <Link href="/admin/barbers" className="mb-4 inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" /> Barbers
      </Link>
      <PageTitle
        title={b.user.name}
        description={`${b.title} · ${b.user.email}`}
        actions={
          <>
            <BarberActiveToggle barberId={b.id} isActive={b.isActive} />
            {b.isActive && (
              <Button asChild variant="outline" size="sm">
                <Link href={`/barbers/${b.slug}`} target="_blank">
                  <ExternalLink /> Public profile
                </Link>
              </Button>
            )}
          </>
        }
      />
      {sp.created === "1" && (
        <div className="mb-6">
          <FormAlert tone="success" message="Barber created. Now set their weekly shifts below so customers can book them." />
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        <Panel title="Weekly shifts" description="Bookable hours also respect the shop's opening hours.">
          <WeeklyScheduleForm defaults={{ barberId: b.id, days }} />
        </Panel>
        <div className="space-y-6">
          <Panel title="Breaks" description="Recurring, e.g. lunch.">
            <BreakList
              barberId={b.id}
              breaks={b.breaks.map((br) => ({
                id: br.id,
                label: br.label,
                time: `${minuteToHHmm(br.startMinute)}–${minuteToHHmm(br.endMinute)}`,
                dayLabel: br.dayOfWeek === null ? "every working day" : WEEKDAYS[br.dayOfWeek],
              }))}
            />
          </Panel>
          <Panel title="Time off" description="Leave, sick days, training. Blocks new bookings.">
            <TimeOffList
              barberId={b.id}
              today={toShopDate(new Date())}
              items={b.timeOff.map((t) => ({
                id: t.id,
                range: `${formatInShopTz(t.startAt, "d MMM HH:mm")} → ${formatInShopTz(t.endAt, "d MMM HH:mm")}`,
                reason: t.reason,
              }))}
            />
          </Panel>
        </div>
      </div>

      <Panel title="Profile & services" className="mt-6">
        <BarberProfileForm
          barberId={b.id}
          services={services}
          defaults={{
            email: b.user.email,
            name: b.user.name,
            phone: b.user.phone ?? "",
            title: b.title,
            bio: b.bio ?? "",
            specialties: b.specialties.join(", "),
            yearsExperience: b.yearsExperience === null ? "" : String(b.yearsExperience),
            instagram: b.instagram ?? "",
            photoUrl: b.photoUrl ?? "",
            sortOrder: String(b.sortOrder),
            serviceIds: b.services.map((s) => s.serviceId),
          }}
        />
      </Panel>
    </>
  );
}

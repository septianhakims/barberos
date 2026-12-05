import type { Metadata } from "next";
import { PageTitle } from "@/components/dashboard/dashboard-shell";
import { EmptyState, Panel } from "@/components/dashboard/ui";
import { BusinessSettingsForm, OperatingHoursForm } from "@/components/dashboard/settings-forms";
import { requireRole } from "@/server/auth/guards";
import { getRecentAudit } from "@/server/queries/admin";
import { getBusinessSettings, getOperatingHours } from "@/server/queries/public";
import { ADMIN_ROLES } from "@/lib/roles";
import { formatInShopTz } from "@/lib/format";
import { minuteToHHmm } from "@/lib/time";

export const metadata: Metadata = { title: "Settings" };

export default async function AdminSettingsPage() {
  await requireRole(ADMIN_ROLES);
  const [s, hours, audit] = await Promise.all([getBusinessSettings(), getOperatingHours(), getRecentAudit(20)]);

  const days = Array.from({ length: 7 }, (_, dow) => {
    const row = hours.find((h) => h.dayOfWeek === dow);
    return {
      dayOfWeek: dow,
      isClosed: row ? row.isClosed : true,
      open: minuteToHHmm(row?.openMinute ?? 600),
      close: minuteToHHmm(row?.closeMinute ?? 1260),
    };
  });

  return (
    <>
      <PageTitle title="Settings" description="Shop profile, booking rules and opening hours. Changes apply to the website immediately." />
      <div className="grid grid-cols-1 gap-6 2xl:grid-cols-[3fr_2fr]">
        <Panel title="Business settings">
          <BusinessSettingsForm
            defaults={{
              shopName: s.shopName,
              tagline: s.tagline ?? "",
              phone: s.phone ?? "",
              whatsapp: s.whatsapp ?? "",
              email: s.email ?? "",
              address: s.address ?? "",
              city: s.city ?? "",
              mapsUrl: s.mapsUrl ?? "",
              instagram: s.instagram ?? "",
              bookingHorizonDays: String(s.bookingHorizonDays),
              minNoticeMinutes: String(s.minNoticeMinutes),
              slotIntervalMinutes: String(s.slotIntervalMinutes),
              cancellationCutoffMinutes: String(s.cancellationCutoffMinutes),
              noShowGraceMinutes: String(s.noShowGraceMinutes),
              autoConfirm: s.autoConfirm,
            }}
          />
        </Panel>
        <div className="space-y-6">
          <Panel title="Opening hours" description="Barber shifts outside these hours are not bookable.">
            <OperatingHoursForm defaults={{ days }} />
          </Panel>
          <Panel title="Recent activity" description="Audit log of sensitive changes">
            {audit.length === 0 ? (
              <EmptyState>No activity yet.</EmptyState>
            ) : (
              <ol className="-my-2 divide-y divide-border text-sm">
                {audit.map((e) => (
                  <li key={e.id} className="py-2.5">
                    <span className="font-mono text-xs">{e.action}</span>
                    <span className="ml-2 text-xs text-muted-foreground">{e.entityType}</span>
                    <span className="block text-xs text-muted-foreground">
                      {formatInShopTz(e.createdAt, "d MMM yyyy HH:mm")} · {e.actor?.name ?? "System"}
                    </span>
                  </li>
                ))}
              </ol>
            )}
          </Panel>
        </div>
      </div>
    </>
  );
}

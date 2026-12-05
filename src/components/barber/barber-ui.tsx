import Link from "next/link";
import { AppointmentStatusBadge } from "@/components/appointments/status-badge";
import { formatInShopTz } from "@/lib/format";
import type { AppointmentStatus } from "@/generated/prisma/enums";

export function NoBarberProfile() {
  return (
    <p className="rounded-lg border border-dashed border-border p-8 text-muted-foreground">
      Your account isn&apos;t linked to a barber profile yet. Ask an admin to set it up.
    </p>
  );
}

export type BarberListItem = {
  id: string;
  reference: string;
  startAt: Date;
  endAt: Date;
  status: AppointmentStatus;
  source: "ONLINE" | "WALK_IN" | "STAFF";
  customerName: string;
  services: string;
};

/** Compact appointment row for the barber workspace. First name only (privacy, PRD §3.1). */
export function BarberAppointmentRow({ a, showDate = false }: { a: BarberListItem; showDate?: boolean }) {
  return (
    <li>
      <Link
        href={`/barber/appointments/${a.reference}`}
        className="flex flex-wrap items-center gap-x-4 gap-y-1 px-4 py-3 text-sm hover:bg-muted/30"
      >
        <span className="w-28 font-mono tabular-nums">
          {showDate && <span className="block text-xs text-muted-foreground">{formatInShopTz(a.startAt, "EEE d MMM")}</span>}
          {formatInShopTz(a.startAt, "HH:mm")}–{formatInShopTz(a.endAt, "HH:mm")}
        </span>
        <span className="min-w-0 flex-1">
          {a.customerName}
          {a.source === "WALK_IN" && <span className="ml-2 text-xs text-muted-foreground">walk-in</span>}
          <span className="block truncate text-xs text-muted-foreground">{a.services}</span>
        </span>
        <AppointmentStatusBadge status={a.status} />
      </Link>
    </li>
  );
}

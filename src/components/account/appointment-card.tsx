import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { AppointmentStatusBadge } from "@/components/appointments/status-badge";
import { formatInShopTz, formatRupiah, formatDuration } from "@/lib/format";
import type { CustomerAppointmentListItem } from "@/server/queries/customer";

export function AppointmentCard({ appointment }: { appointment: CustomerAppointmentListItem }) {
  const a = appointment;
  return (
    <Link
      href={`/account/appointments/${a.reference}`}
      className="group grid grid-cols-[auto_1fr_auto] items-center gap-5 border border-border bg-card/40 p-5 transition-colors hover:border-primary/50 sm:gap-8 sm:p-6"
    >
      <div className="w-16 border-r border-border pr-5 text-center sm:w-20 sm:pr-8">
        <p className="text-xs tracking-widest text-muted-foreground uppercase">{formatInShopTz(a.startAt, "MMM")}</p>
        <p className="font-display text-4xl leading-none">{formatInShopTz(a.startAt, "d")}</p>
        <p className="mt-1 text-xs text-muted-foreground">{formatInShopTz(a.startAt, "EEE")}</p>
      </div>
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-3">
          <AppointmentStatusBadge status={a.status} />
          <span className="font-mono text-xs text-muted-foreground">{a.reference}</span>
        </div>
        <p className="mt-2 truncate text-lg text-foreground">{a.items.map((i) => i.serviceName).join(" + ")}</p>
        <p className="mt-1 text-sm text-muted-foreground">
          {formatInShopTz(a.startAt, "HH:mm")}–{formatInShopTz(a.endAt, "HH:mm")} · with {a.barber.user.name} ·{" "}
          {formatDuration(a.totalDuration)}
        </p>
      </div>
      <div className="flex items-center gap-3">
        <span className="hidden font-display text-lg tabular-nums sm:inline">{formatRupiah(a.totalPrice)}</span>
        <ChevronRight className="size-4 text-muted-foreground transition-transform group-hover:translate-x-0.5" />
      </div>
    </Link>
  );
}

import { formatDuration, formatRupiah } from "@/lib/format";
import { cn } from "@/lib/utils";

type SummaryService = { name: string; durationMinutes: number; price: number };

/** Running summary of the booking so far. Server component; actions go in `children`. */
export function BookingSummary({
  services,
  totalDuration,
  totalPrice,
  barberName,
  date,
  time,
  className,
  children,
}: {
  services: SummaryService[];
  totalDuration: number;
  totalPrice: number;
  barberName?: string | null;
  date?: string | null;
  time?: string | null;
  className?: string;
  children?: React.ReactNode;
}) {
  return (
    <aside aria-label="Booking summary" className={cn("border border-border bg-card/40", className)}>
      <div className="border-b border-border px-6 py-4">
        <p className="eyebrow">Your booking</p>
      </div>
      <dl className="space-y-4 px-6 py-5 text-sm">
        <div>
          <dt className="text-xs tracking-wider text-muted-foreground uppercase">Services</dt>
          <dd className="mt-2 space-y-1.5">
            {services.map((s) => (
              <div key={s.name} className="flex items-baseline justify-between gap-3">
                <span className="text-foreground">{s.name}</span>
                <span className="tabular-nums text-muted-foreground">{formatRupiah(s.price)}</span>
              </div>
            ))}
          </dd>
        </div>
        <div className="flex justify-between gap-3">
          <dt className="text-muted-foreground">Barber</dt>
          <dd className="text-right text-foreground">{barberName ?? "—"}</dd>
        </div>
        <div className="flex justify-between gap-3">
          <dt className="text-muted-foreground">When</dt>
          <dd className="text-right text-foreground">
            {date ? (
              <>
                {date}
                {time && <span className="block font-display text-xl text-primary">{time} WIB</span>}
              </>
            ) : (
              "—"
            )}
          </dd>
        </div>
        <div className="flex justify-between gap-3">
          <dt className="text-muted-foreground">Duration</dt>
          <dd className="text-foreground">{formatDuration(totalDuration)}</dd>
        </div>
      </dl>
      <div className="flex items-baseline justify-between border-t border-border px-6 py-5">
        <span className="text-sm text-muted-foreground">Total</span>
        <span className="font-display text-3xl tabular-nums">{formatRupiah(totalPrice)}</span>
      </div>
      {children && <div className="border-t border-border px-6 py-5">{children}</div>}
      <p className="border-t border-border px-6 py-4 text-xs leading-relaxed text-muted-foreground">
        Pay at the shop after your service — cash or QRIS. Price is fixed at booking.
      </p>
    </aside>
  );
}

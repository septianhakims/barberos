import Link from "next/link";
import { Reveal } from "@/components/motion/reveal";
import { formatInShopTz, formatShopDateLabel } from "@/lib/format";
import { shopDateTime, type ShopDate } from "@/lib/time";
import { cn } from "@/lib/utils";

/**
 * Date strip + time-slot grid. Server components: every choice is a link that
 * updates the URL, so the slots shown always come from a fresh server check.
 */

export type DateOption = { date: ShopDate; slotCount: number };

export function DateStrip({
  dates,
  selected,
  today,
  hrefFor,
}: {
  dates: DateOption[];
  selected: ShopDate;
  today: ShopDate;
  hrefFor: (date: ShopDate) => string;
}) {
  return (
    <div className="-mx-5 overflow-x-auto px-5 pb-2 sm:mx-0 sm:px-0">
      <ul className="flex min-w-max gap-2" aria-label="Choose a date">
        {dates.map(({ date, slotCount }) => {
          const noon = shopDateTime(date, 12 * 60);
          const active = date === selected;
          const disabled = slotCount === 0;
          const label = date === today ? "Today" : formatInShopTz(noon, "EEE");
          const body = (
            <>
              <span className="text-[0.65rem] tracking-[0.18em] uppercase">{label}</span>
              <span className="font-display text-2xl leading-none">{formatInShopTz(noon, "d")}</span>
              <span className="text-[0.65rem] text-muted-foreground">
                {disabled ? "Full" : formatInShopTz(noon, "MMM")}
              </span>
            </>
          );
          const base = "flex w-16 flex-col items-center gap-1.5 border py-3 transition-colors";
          return (
            <li key={date}>
              {disabled ? (
                <span
                  aria-disabled="true"
                  aria-label={`${formatShopDateLabel(date, today)}: no availability`}
                  className={cn(base, "cursor-not-allowed border-border/50 text-muted-foreground/50 line-through decoration-transparent")}
                >
                  {body}
                </span>
              ) : (
                <Link
                  href={hrefFor(date)}
                  scroll={false}
                  aria-current={active ? "date" : undefined}
                  aria-label={`${formatShopDateLabel(date, today, "EEEE d MMMM")}, ${slotCount} times available`}
                  className={cn(
                    base,
                    active
                      ? "border-primary bg-primary text-primary-foreground [&_span]:text-primary-foreground"
                      : "border-border text-foreground hover:border-primary/50",
                  )}
                >
                  {body}
                </Link>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

type SlotOption = { minute: number; time: string };

const PERIODS = [
  { label: "Morning", from: 0, to: 12 * 60 },
  { label: "Afternoon", from: 12 * 60, to: 17 * 60 },
  { label: "Evening", from: 17 * 60, to: 24 * 60 },
] as const;

export function SlotGrid({
  slots,
  selected,
  hrefFor,
  emptyMessage,
  animationKey,
}: {
  slots: SlotOption[];
  selected: string | null;
  hrefFor: (time: string) => string;
  emptyMessage: React.ReactNode;
  /** Changing this replays the entrance animation (e.g. the selected date). */
  animationKey: string;
}) {
  if (slots.length === 0) {
    return <div className="border border-dashed border-border p-8 text-center text-sm text-muted-foreground">{emptyMessage}</div>;
  }

  return (
    <Reveal key={animationKey} immediate stagger={0.012} y={10} className="space-y-8">
      {PERIODS.map((period) => {
        const list = slots.filter((s) => s.minute >= period.from && s.minute < period.to);
        if (list.length === 0) return null;
        return (
          <section key={period.label} aria-label={period.label}>
            <h3 className="eyebrow mb-3">{period.label}</h3>
            <ul className="grid grid-cols-3 gap-2 sm:grid-cols-4 lg:grid-cols-5">
              {list.map((slot) => {
                const active = slot.time === selected;
                return (
                  <li key={slot.time} data-reveal>
                    <Link
                      href={hrefFor(slot.time)}
                      scroll={false}
                      aria-current={active ? "true" : undefined}
                      className={cn(
                        "block border py-2.5 text-center font-mono text-sm tabular-nums transition-colors",
                        active
                          ? "border-primary bg-primary text-primary-foreground"
                          : "border-border text-foreground hover:border-primary/60 hover:text-primary",
                      )}
                    >
                      {slot.time}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </section>
        );
      })}
    </Reveal>
  );
}

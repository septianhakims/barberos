import { minuteToHHmm, shopMinuteOfDay, toShopDate, shopDayOfWeek } from "@/lib/time";

export const WEEKDAYS = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
] as const;

export type OpeningHoursRow = {
  dayOfWeek: number;
  isClosed: boolean;
  openMinute: number;
  closeMinute: number;
};

/** "10:00 – 21:00" or "Closed". */
export function formatHoursRange(row: OpeningHoursRow | undefined): string {
  if (!row || row.isClosed) return "Closed";
  return `${minuteToHHmm(row.openMinute)} – ${minuteToHHmm(row.closeMinute)}`;
}

/** Monday-first ordering, the usual convention for Indonesian business hours. */
export function mondayFirst<T extends { dayOfWeek: number }>(rows: T[]): T[] {
  return [...rows].sort((a, b) => ((a.dayOfWeek + 6) % 7) - ((b.dayOfWeek + 6) % 7));
}

export type OpenState =
  | { open: true; closesAt: string }
  | { open: false; nextOpen: { day: string; at: string } | null };

/** Whether the shop is open at `now` (shop timezone), and when it next changes. */
export function getOpenState(rows: OpeningHoursRow[], now: Date = new Date()): OpenState {
  const today = toShopDate(now);
  const dow = shopDayOfWeek(today);
  const minute = shopMinuteOfDay(now);
  const byDay = new Map(rows.map((r) => [r.dayOfWeek, r]));

  const t = byDay.get(dow);
  if (t && !t.isClosed && minute >= t.openMinute && minute < t.closeMinute) {
    return { open: true, closesAt: minuteToHHmm(t.closeMinute) };
  }
  if (t && !t.isClosed && minute < t.openMinute) {
    return { open: false, nextOpen: { day: "today", at: minuteToHHmm(t.openMinute) } };
  }
  for (let i = 1; i <= 7; i++) {
    const d = (dow + i) % 7;
    const r = byDay.get(d);
    if (r && !r.isClosed) {
      return {
        open: false,
        nextOpen: { day: i === 1 ? "tomorrow" : WEEKDAYS[d], at: minuteToHHmm(r.openMinute) },
      };
    }
  }
  return { open: false, nextOpen: null };
}

/** wa.me link from a phone number in any common format. */
export function whatsappHref(phone: string, text?: string): string {
  const digits = phone.replace(/\D/g, "").replace(/^0/, "62");
  return `https://wa.me/${digits}${text ? `?text=${encodeURIComponent(text)}` : ""}`;
}

export function telHref(phone: string): string {
  return `tel:${phone.replace(/[^\d+]/g, "")}`;
}

export function instagramHref(handle: string): string {
  return `https://instagram.com/${handle.replace(/^@/, "")}`;
}

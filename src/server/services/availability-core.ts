/**
 * Pure availability engine (PRD BK-005, §4.4). No database access: the loader in
 * ./availability.ts gathers schedules, breaks, time off and appointments, and
 * this module turns them into bookable start times.
 *
 * Rules
 * - A barber is bookable only inside their active weekly shift, intersected with
 *   the shop's opening hours for that weekday.
 * - Breaks, one-off time off and active appointments (anything except Cancelled /
 *   No Show) block time.
 * - Start times are aligned to the slot interval from shop-local midnight
 *   (e.g. :00 / :15 / :30 / :45) and the whole service duration must fit.
 * - Starts earlier than `now + minimum notice` are not offered.
 */

import { shopDateTime, shopDayOfWeek, minuteToHHmm, type ShopDate } from "@/lib/time";

/** Half-open instant interval [start, end) in epoch milliseconds. */
export type Interval = { start: number; end: number };

export type WeeklyShift = { dayOfWeek: number; startMinute: number; endMinute: number };
export type WeeklyBreak = { dayOfWeek: number | null; startMinute: number; endMinute: number };
export type OpeningHours = { dayOfWeek: number; isClosed: boolean; openMinute: number; closeMinute: number };

export type BarberAvailabilityInput = {
  barberId: string;
  shifts: WeeklyShift[];
  breaks: WeeklyBreak[];
  /** One-off unavailability and existing active appointments, as instants. */
  busy: Interval[];
};

export type AvailabilityRules = {
  durationMinutes: number;
  slotIntervalMinutes: number;
  /** Earliest bookable start (now + minimum notice), epoch ms. */
  earliestStart: number;
};

export type Slot = {
  /** Minutes since shop-local midnight. */
  minute: number;
  /** "HH:mm" in shop time. */
  time: string;
  startAt: Date;
  /** Barbers free for the whole duration at this start, in input order. */
  barberIds: string[];
};

const MINUTE = 60_000;

export function overlaps(a: Interval, b: Interval): boolean {
  return a.start < b.end && b.start < a.end;
}

/** The barber's working windows on `date` (shift ∩ opening hours), as instants. */
export function workingWindows(
  date: ShopDate,
  barber: Pick<BarberAvailabilityInput, "shifts">,
  hours: OpeningHours[],
): Interval[] {
  const dow = shopDayOfWeek(date);
  const shop = hours.find((h) => h.dayOfWeek === dow);
  if (!shop || shop.isClosed) return [];
  const windows: Interval[] = [];
  for (const shift of barber.shifts) {
    if (shift.dayOfWeek !== dow) continue;
    const from = Math.max(shift.startMinute, shop.openMinute);
    const to = Math.min(shift.endMinute, shop.closeMinute);
    if (to > from) windows.push({ start: shopDateTime(date, from).getTime(), end: shopDateTime(date, to).getTime() });
  }
  return windows;
}

/** Recurring breaks that apply on `date`, as instants. */
export function breakIntervals(date: ShopDate, breaks: WeeklyBreak[]): Interval[] {
  const dow = shopDayOfWeek(date);
  return breaks
    .filter((b) => b.dayOfWeek === null || b.dayOfWeek === dow)
    .map((b) => ({ start: shopDateTime(date, b.startMinute).getTime(), end: shopDateTime(date, b.endMinute).getTime() }));
}

/** Bookable start instants (epoch ms) for one barber on one date. */
export function barberStartTimes(
  date: ShopDate,
  barber: BarberAvailabilityInput,
  hours: OpeningHours[],
  rules: AvailabilityRules,
): number[] {
  const durationMs = rules.durationMinutes * MINUTE;
  const stepMs = rules.slotIntervalMinutes * MINUTE;
  if (durationMs <= 0 || stepMs <= 0) return [];

  const midnight = shopDateTime(date, 0).getTime();
  const blocked = [...breakIntervals(date, barber.breaks), ...barber.busy];
  const starts: number[] = [];

  for (const window of workingWindows(date, barber, hours)) {
    // First aligned start at or after the window opens.
    let start = midnight + Math.ceil((window.start - midnight) / stepMs) * stepMs;
    for (; start + durationMs <= window.end; start += stepMs) {
      if (start < rules.earliestStart) continue;
      const candidate = { start, end: start + durationMs };
      if (!blocked.some((b) => overlaps(candidate, b))) starts.push(start);
    }
  }
  return starts;
}

/** Union of bookable slots across barbers on one date, sorted by time. */
export function daySlots(
  date: ShopDate,
  barbers: BarberAvailabilityInput[],
  hours: OpeningHours[],
  rules: AvailabilityRules,
): Slot[] {
  const midnight = shopDateTime(date, 0).getTime();
  const byStart = new Map<number, string[]>();
  for (const barber of barbers) {
    for (const start of barberStartTimes(date, barber, hours, rules)) {
      const list = byStart.get(start);
      if (list) list.push(barber.barberId);
      else byStart.set(start, [barber.barberId]);
    }
  }
  return [...byStart.entries()]
    .sort(([a], [b]) => a - b)
    .map(([start, barberIds]) => {
      const minute = Math.round((start - midnight) / MINUTE);
      return { minute, time: minuteToHHmm(minute), startAt: new Date(start), barberIds };
    });
}

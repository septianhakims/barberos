import { TZDate } from "@date-fns/tz";
import { siteConfig } from "@/config/site";

/**
 * Shop-timezone helpers. All instants are stored in UTC; recurring wall-clock
 * values (shifts, breaks, opening hours) are "minutes since midnight" in the
 * shop timezone (Asia/Jakarta).
 */
export const SHOP_TZ = siteConfig.timezone;

/** "yyyy-MM-dd" calendar date as seen in the shop timezone. */
export type ShopDate = string;

/** The instant at `minuteOfDay` on the shop-local calendar date `date`. */
export function shopDateTime(date: ShopDate, minuteOfDay: number, tz: string = SHOP_TZ): Date {
  const [y, m, d] = date.split("-").map(Number);
  const local = new TZDate(y, m - 1, d, 0, 0, 0, 0, tz);
  return new Date(local.getTime() + minuteOfDay * 60_000);
}

/** Shop-local calendar date of an instant. */
export function toShopDate(instant: Date, tz: string = SHOP_TZ): ShopDate {
  const t = new TZDate(instant.getTime(), tz);
  const mm = String(t.getMonth() + 1).padStart(2, "0");
  const dd = String(t.getDate()).padStart(2, "0");
  return `${t.getFullYear()}-${mm}-${dd}`;
}

/** Shop-local weekday (0 = Sunday … 6 = Saturday) of a shop date. */
export function shopDayOfWeek(date: ShopDate, tz: string = SHOP_TZ): number {
  return new TZDate(shopDateTime(date, 0, tz).getTime(), tz).getDay();
}

/** Minutes since shop-local midnight for an instant. */
export function shopMinuteOfDay(instant: Date, tz: string = SHOP_TZ): number {
  const t = new TZDate(instant.getTime(), tz);
  return t.getHours() * 60 + t.getMinutes();
}

/** Add whole days to a shop date. */
export function addShopDays(date: ShopDate, days: number, tz: string = SHOP_TZ): ShopDate {
  const [y, m, d] = date.split("-").map(Number);
  const t = new TZDate(y, m - 1, d + days, 12, 0, 0, 0, tz);
  return toShopDate(new Date(t.getTime()), tz);
}

/** "HH:mm" for a minute-of-day value. */
export function minuteToHHmm(minute: number): string {
  const h = Math.floor(minute / 60);
  const m = minute % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

/** Parse "HH:mm" to minute-of-day. Throws on malformed input. */
export function hhmmToMinute(value: string): number {
  const match = /^([01]\d|2[0-4]):([0-5]\d)$/.exec(value);
  if (!match) throw new Error(`Invalid time "${value}"`);
  const minute = Number(match[1]) * 60 + Number(match[2]);
  if (minute > 1440) throw new Error(`Invalid time "${value}"`);
  return minute;
}

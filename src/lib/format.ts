import { TZDate } from "@date-fns/tz";
import { format as dfFormat } from "date-fns";
import { siteConfig } from "@/config/site";
import { addShopDays, shopDateTime, type ShopDate } from "@/lib/time";

const rupiah = new Intl.NumberFormat(siteConfig.locale, {
  style: "currency",
  currency: siteConfig.currency,
  maximumFractionDigits: 0,
});

/** Format an integer rupiah amount, e.g. 45000 -> "Rp 45.000". */
export function formatRupiah(amount: number): string {
  return rupiah.format(amount);
}

/** "30 min", "1 h 30 min". */
export function formatDuration(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (h === 0) return `${m} min`;
  if (m === 0) return `${h} h`;
  return `${h} h ${m} min`;
}

/**
 * Format an instant in the shop's operational timezone (Asia/Jakarta),
 * regardless of the server's or browser's local timezone.
 */
export function formatInShopTz(date: Date | string | number, pattern: string): string {
  return dfFormat(new TZDate(new Date(date), siteConfig.timezone), pattern);
}

/** "Today", "Tomorrow" or e.g. "Sat, 12 Dec" for a shop-local calendar date. */
export function formatShopDateLabel(date: ShopDate, today: ShopDate, pattern = "EEE, d MMM"): string {
  if (date === today) return "Today";
  if (date === addShopDays(today, 1)) return "Tomorrow";
  return formatInShopTz(shopDateTime(date, 12 * 60), pattern);
}

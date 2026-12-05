/**
 * Static brand + business defaults.
 *
 * Operational settings (booking horizon, slot interval, cancellation cutoff,
 * opening hours, contact details) are persisted in the database and editable
 * from /admin/settings. The values below are only the defaults used by the
 * seed script and as a fallback if a setting row is missing.
 */
export const siteConfig = {
  name: "BARBEROS",
  tagline: "The craft of the cut.",
  description:
    "BARBEROS is a premium barbershop in Jakarta. Precision haircuts, hot-towel shaves and grooming by master barbers — book your chair online.",
  locale: "id-ID",
  currency: "IDR",
  timezone: "Asia/Jakarta",
} as const;

export const bookingDefaults = {
  /** How many days ahead a customer may book (PRD §13: 14 days). */
  bookingHorizonDays: 14,
  /** Minimum minutes between "now" and the start of a new booking. */
  minNoticeMinutes: 60,
  /** Granularity of offered start times (PRD §13: 15 minutes). */
  slotIntervalMinutes: 15,
  /** Customer self-cancel cutoff before start (PRD §13: 2 hours). */
  cancellationCutoffMinutes: 120,
  /** Minutes after start before an un-arrived booking may be marked No Show. */
  noShowGraceMinutes: 15,
  /** PRD §13: auto-confirm after a successful slot reservation. */
  autoConfirm: true,
} as const;

/** Booking guard rails that are not (yet) editable from the dashboard. */
export const bookingLimits = {
  /** Upcoming active bookings a customer may hold at once (anti-abuse). */
  maxUpcomingPerCustomer: 3,
  /** Services that can be combined into one appointment. */
  maxServicesPerBooking: 4,
  /** Longest single appointment that can be booked online, in minutes. */
  maxBookingMinutes: 240,
} as const;

export type BookingSettings = {
  bookingHorizonDays: number;
  minNoticeMinutes: number;
  slotIntervalMinutes: number;
  cancellationCutoffMinutes: number;
  noShowGraceMinutes: number;
  autoConfirm: boolean;
};

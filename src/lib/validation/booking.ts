import { z } from "zod";
import { bookingLimits } from "@/config/site";

/**
 * Booking flow state lives in the URL (?services=a,b&barber=slug&date=…&time=…)
 * so every step is linkable, survives sign-in redirects and needs no client store.
 * These schemas are shared by the pages (lenient parsing) and the Server
 * Actions (strict validation).
 */

export const ANY_BARBER = "any";

const slug = z
  .string()
  .trim()
  .toLowerCase()
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Invalid value")
  .max(100);

export const shopDateSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Choose a date")
  .refine((v) => {
    const [y, m, d] = v.split("-").map(Number);
    const dt = new Date(Date.UTC(y, m - 1, d));
    return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
  }, "Choose a valid date");

export const timeSchema = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Choose a time");

export const serviceSlugsSchema = z
  .array(slug)
  .min(1, "Choose at least one service")
  .max(bookingLimits.maxServicesPerBooking, `Choose up to ${bookingLimits.maxServicesPerBooking} services`)
  .transform((list) => Array.from(new Set(list)));

export const barberChoiceSchema = z.union([z.literal(ANY_BARBER), slug]);

export const bookingReferenceSchema = z
  .string()
  .trim()
  .toUpperCase()
  .regex(/^BRB-[0-9A-Z]{6}$/, "Invalid booking reference");

export const createBookingSchema = z.object({
  services: serviceSlugsSchema,
  barber: barberChoiceSchema,
  date: shopDateSchema,
  time: timeSchema,
  notes: z
    .string()
    .trim()
    .max(500, "Keep notes under 500 characters")
    .optional()
    .transform((v) => (v ? v : undefined)),
});
export type CreateBookingInput = z.input<typeof createBookingSchema>;

/** Client form for the confirmation step (the slot itself comes from the URL). */
export const bookingNotesSchema = z.object({
  notes: z.string().trim().max(500, "Keep notes under 500 characters"),
});
export type BookingNotesInput = z.infer<typeof bookingNotesSchema>;

export const cancelBookingSchema = z.object({
  reference: bookingReferenceSchema,
  reason: z
    .string()
    .trim()
    .max(300, "Keep the reason under 300 characters")
    .optional()
    .transform((v) => (v ? v : undefined)),
});
export type CancelBookingInput = z.input<typeof cancelBookingSchema>;

export const rescheduleBookingSchema = z.object({
  reference: bookingReferenceSchema,
  date: shopDateSchema,
  time: timeSchema,
});
export type RescheduleBookingInput = z.input<typeof rescheduleBookingSchema>;

// ───────────────────────── URL helpers ─────────────────────────

export type BookingQuery = {
  services: string[];
  barber: string | null;
  date: string | null;
  time: string | null;
};

type SearchParamsRecord = Record<string, string | string[] | undefined>;

function first(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

/** Lenient parse of booking search params: invalid pieces are dropped, never thrown. */
export function parseBookingQuery(sp: SearchParamsRecord): BookingQuery {
  const rawServices = (first(sp.services) ?? "").split(",").filter(Boolean);
  const services = serviceSlugsSchema.safeParse(rawServices);
  const barber = barberChoiceSchema.safeParse(first(sp.barber));
  const date = shopDateSchema.safeParse(first(sp.date));
  const time = timeSchema.safeParse(first(sp.time));
  return {
    services: services.success ? services.data : [],
    barber: barber.success ? barber.data : null,
    date: date.success ? date.data : null,
    time: time.success ? time.data : null,
  };
}

export type BookingStep = "service" | "barber" | "schedule" | "confirmation";

/** Build a booking-step URL carrying the given state. */
export function bookingHref(step: BookingStep, q: Partial<BookingQuery>): string {
  const params = new URLSearchParams();
  if (q.services && q.services.length > 0) params.set("services", q.services.join(","));
  if (q.barber) params.set("barber", q.barber);
  if (q.date) params.set("date", q.date);
  if (q.time) params.set("time", q.time);
  const qs = params.toString().replaceAll("%2C", ",");
  return `/booking/${step}${qs ? `?${qs}` : ""}`;
}

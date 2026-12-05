import { z } from "zod";
import { emailSchema, nameSchema, passwordSchema, phoneSchema } from "./auth";
import { barberChoiceSchema, serviceSlugsSchema, shopDateSchema, timeSchema } from "./booking";

/**
 * Validation for the management dashboard. Shared by client forms (React Hook
 * Form) and Server Actions, which always re-validate.
 */

const optionalText = (max: number, message = `Keep it under ${max} characters`) =>
  z
    .string()
    .trim()
    .max(max, message)
    .transform((v) => (v ? v : null));

const hhmm = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$|^24:00$/, "Use HH:mm");

export const uuidSchema = z.uuid("Invalid id");

// ───────────────────────── Appointments ─────────────────────────

export const STATUS_VALUES = ["PENDING", "CONFIRMED", "CHECKED_IN", "IN_PROGRESS", "COMPLETED", "CANCELLED", "NO_SHOW"] as const;

export const statusChangeSchema = z.object({
  reference: z.string().trim().toUpperCase().regex(/^BRB-[0-9A-Z]{6}$/, "Invalid reference"),
  to: z.enum(STATUS_VALUES),
  cancelReason: optionalText(300).optional(),
});
export type StatusChangeFormInput = z.input<typeof statusChangeSchema>;

export const walkInSchema = z
  .object({
    customerMode: z.enum(["guest", "account"]),
    customerEmail: z.string().trim().toLowerCase().max(254).optional(),
    guestName: z.string().trim().max(120).optional(),
    guestPhone: z.string().trim().max(32).optional(),
    services: serviceSlugsSchema,
    barber: barberChoiceSchema,
    date: shopDateSchema,
    time: timeSchema,
    notes: z.string().trim().max(500).optional(),
    source: z.enum(["WALK_IN", "STAFF"]),
  })
  .superRefine((v, ctx) => {
    if (v.customerMode === "account" && !emailSchema.safeParse(v.customerEmail ?? "").success) {
      ctx.addIssue({ code: "custom", path: ["customerEmail"], message: "Enter the customer's account email" });
    }
    if (v.customerMode === "guest" && (v.guestName ?? "").length < 2) {
      ctx.addIssue({ code: "custom", path: ["guestName"], message: "Enter the guest's name" });
    }
    if (v.customerMode === "guest" && v.guestPhone && !phoneSchema.safeParse(v.guestPhone).success) {
      ctx.addIssue({ code: "custom", path: ["guestPhone"], message: "Enter a valid Indonesian mobile number" });
    }
  });
export type WalkInInput = z.input<typeof walkInSchema>;

// ───────────────────────── Payments ─────────────────────────

export const recordPaymentSchema = z
  .object({
    reference: z.string().trim().toUpperCase().regex(/^BRB-[0-9A-Z]{6}$/, "Invalid reference"),
    method: z.enum(["CASH", "QRIS"], "Choose a payment method"),
    discount: z.coerce.number<string | number>().int("Whole rupiah only").min(0, "Can't be negative"),
    paymentRef: optionalText(100),
    notes: optionalText(500),
  })
  .refine((v) => v.method !== "QRIS" || v.paymentRef, {
    path: ["paymentRef"],
    message: "Enter the QRIS reference",
  });
export type RecordPaymentInput = z.input<typeof recordPaymentSchema>;

export const refundSchema = z.object({
  transactionId: uuidSchema,
  amount: z.coerce.number<string | number>().int("Whole rupiah only").min(1, "Enter an amount"),
  reason: z.string().trim().min(3, "Give a reason").max(300),
});
export type RefundInput = z.input<typeof refundSchema>;

// ───────────────────────── Catalog ─────────────────────────

export const serviceSchema = z.object({
  id: uuidSchema.optional(),
  name: z.string().trim().min(2, "Enter a name").max(100),
  description: optionalText(1000),
  durationMinutes: z.coerce
    .number<string | number>()
    .int()
    .min(5, "At least 5 minutes")
    .max(480, "At most 8 hours")
    .refine((v) => v % 5 === 0, "Use steps of 5 minutes"),
  price: z.coerce.number<string | number>().int("Whole rupiah only").min(0).max(100_000_000),
  categoryId: z
    .string()
    .transform((v) => (v ? v : null))
    .pipe(uuidSchema.nullable()),
  isActive: z.boolean(),
  isFeatured: z.boolean(),
  sortOrder: z.coerce.number<string | number>().int().min(0).max(10_000),
});
export type ServiceInput = z.input<typeof serviceSchema>;

export const categorySchema = z.object({ name: z.string().trim().min(2, "Enter a name").max(80) });
export type CategoryInput = z.input<typeof categorySchema>;

const specialtiesSchema = z
  .string()
  .max(400)
  .transform((v) =>
    Array.from(new Set(v.split(",").map((s) => s.trim()).filter(Boolean))).slice(0, 8),
  );

const urlOrEmpty = z
  .string()
  .trim()
  .max(1000)
  .refine((v) => v === "" || /^https:\/\/\S+$/.test(v), "Use an https:// link")
  .transform((v) => (v ? v : null));

const instagramHandle = z
  .string()
  .trim()
  .max(60)
  .transform((v) => v.replace(/^@/, ""))
  .refine((v) => v === "" || /^[A-Za-z0-9._]{1,30}$/.test(v), "Use an Instagram handle, e.g. barberos.id")
  .transform((v) => (v ? v : null));

export const barberProfileSchema = z.object({
  name: nameSchema,
  phone: phoneSchema,
  title: z.string().trim().min(2, "Enter a title").max(80),
  bio: optionalText(1500),
  specialties: specialtiesSchema,
  yearsExperience: z
    .union([z.literal(""), z.coerce.number<string | number>().int().min(0).max(60)])
    .transform((v) => (v === "" ? null : v)),
  instagram: instagramHandle,
  photoUrl: urlOrEmpty,
  sortOrder: z.coerce.number<string | number>().int().min(0).max(10_000),
  serviceIds: z.array(uuidSchema).max(100),
});
export type BarberProfileInput = z.input<typeof barberProfileSchema>;

export const createBarberSchema = barberProfileSchema.extend({
  email: emailSchema,
  password: passwordSchema,
});
export type CreateBarberInput = z.input<typeof createBarberSchema>;

/** What barbers may edit about themselves. Title, photo, services and schedule stay with admins. */
export const barberSelfProfileSchema = z.object({
  bio: optionalText(1500),
  specialties: specialtiesSchema,
  instagram: instagramHandle,
});
export type BarberSelfProfileInput = z.input<typeof barberSelfProfileSchema>;

const dayRow = z.object({
  dayOfWeek: z.number().int().min(0).max(6),
  isActive: z.boolean(),
  start: hhmm,
  end: hhmm,
});

export const weeklyScheduleSchema = z
  .object({ barberId: uuidSchema, days: z.array(dayRow).length(7) })
  .superRefine((v, ctx) => {
    v.days.forEach((d, i) => {
      if (d.isActive && d.end <= d.start) {
        ctx.addIssue({ code: "custom", path: ["days", i, "end"], message: "End must be after start" });
      }
    });
  });
export type WeeklyScheduleInput = z.input<typeof weeklyScheduleSchema>;

export const breakSchema = z
  .object({
    barberId: uuidSchema,
    dayOfWeek: z.string().transform((v) => (v === "" || v === "all" ? null : Number(v))).pipe(z.number().int().min(0).max(6).nullable()),
    start: hhmm,
    end: hhmm,
    label: z.string().trim().min(1, "Enter a label").max(80),
  })
  .refine((v) => v.end > v.start, { path: ["end"], message: "End must be after start" });
export type BreakInput = z.input<typeof breakSchema>;

export const timeOffSchema = z
  .object({
    barberId: uuidSchema,
    startDate: shopDateSchema,
    startTime: hhmm,
    endDate: shopDateSchema,
    endTime: hhmm,
    reason: optionalText(200),
  })
  .refine((v) => `${v.endDate} ${v.endTime}` > `${v.startDate} ${v.startTime}`, {
    path: ["endTime"],
    message: "End must be after start",
  });
export type TimeOffInput = z.input<typeof timeOffSchema>;

// ───────────────────────── Settings ─────────────────────────

export const businessSettingsSchema = z.object({
  shopName: z.string().trim().min(2).max(120),
  tagline: optionalText(200),
  phone: optionalText(32),
  whatsapp: z
    .string()
    .trim()
    .max(32)
    .refine((v) => v === "" || phoneSchema.safeParse(v).success, "Enter a valid Indonesian mobile number")
    .transform((v) => (v ? phoneSchema.parse(v) : null)),
  email: z
    .string()
    .trim()
    .max(254)
    .refine((v) => v === "" || emailSchema.safeParse(v).success, "Enter a valid email")
    .transform((v) => (v ? v.toLowerCase() : null)),
  address: optionalText(300),
  city: optionalText(120),
  mapsUrl: urlOrEmpty,
  instagram: instagramHandle,
  bookingHorizonDays: z.coerce.number<string | number>().int().min(1, "At least 1 day").max(90, "At most 90 days"),
  minNoticeMinutes: z.coerce.number<string | number>().int().min(0).max(2880, "At most 48 hours"),
  slotIntervalMinutes: z.coerce
    .number<string | number>()
    .int()
    .refine((v) => [5, 10, 15, 20, 30, 60].includes(v), "Use 5, 10, 15, 20, 30 or 60"),
  cancellationCutoffMinutes: z.coerce.number<string | number>().int().min(0).max(10_080, "At most 7 days"),
  noShowGraceMinutes: z.coerce.number<string | number>().int().min(0).max(240),
  autoConfirm: z.boolean(),
});
export type BusinessSettingsInput = z.input<typeof businessSettingsSchema>;

export const operatingHoursSchema = z
  .object({ days: z.array(z.object({ dayOfWeek: z.number().int().min(0).max(6), isClosed: z.boolean(), open: hhmm, close: hhmm })).length(7) })
  .superRefine((v, ctx) => {
    v.days.forEach((d, i) => {
      if (!d.isClosed && d.close <= d.open) {
        ctx.addIssue({ code: "custom", path: ["days", i, "close"], message: "Closing must be after opening" });
      }
    });
  });
export type OperatingHoursInput = z.input<typeof operatingHoursSchema>;

// ───────────────────────── People ─────────────────────────

export const customerNoteSchema = z.object({
  customerId: uuidSchema,
  body: z.string().trim().min(2, "Write a note").max(1000),
});
export type CustomerNoteInput = z.input<typeof customerNoteSchema>;

export const userRoleSchema = z.object({
  userId: uuidSchema,
  role: z.enum(["SUPER_ADMIN", "ADMIN", "CUSTOMER"]),
});

export const userActiveSchema = z.object({ userId: uuidSchema, isActive: z.boolean() });

export const createStaffSchema = z.object({
  name: nameSchema,
  email: emailSchema,
  phone: phoneSchema,
  password: passwordSchema,
  role: z.enum(["SUPER_ADMIN", "ADMIN"]),
});
export type CreateStaffInput = z.input<typeof createStaffSchema>;

import "server-only";
import { db } from "@/server/db";
import { getBusinessSettings, getOperatingHours } from "@/server/queries/public";
import { addShopDays, shopDateTime, toShopDate, type ShopDate } from "@/lib/time";
import type { BookingSettings } from "@/config/site";
import type { AppointmentStatus } from "@/generated/prisma/enums";
import { daySlots, type BarberAvailabilityInput, type Slot } from "./availability-core";

/**
 * Database-backed availability (PRD BK-005). Loads everything needed for a date
 * range in a handful of queries, then delegates the rules to availability-core.
 * Used both to render the booking UI and to revalidate at confirmation time.
 */

/** Statuses that hold a barber's time. Cancelled and No Show release it. */
export const BLOCKING_STATUSES: AppointmentStatus[] = ["PENDING", "CONFIRMED", "CHECKED_IN", "IN_PROGRESS", "COMPLETED"];

export async function getBookingSettings(): Promise<BookingSettings> {
  const s = await getBusinessSettings();
  return {
    bookingHorizonDays: s.bookingHorizonDays,
    minNoticeMinutes: s.minNoticeMinutes,
    slotIntervalMinutes: s.slotIntervalMinutes,
    cancellationCutoffMinutes: s.cancellationCutoffMinutes,
    noShowGraceMinutes: s.noShowGraceMinutes,
    autoConfirm: s.autoConfirm,
  };
}

/** Dates customers may book: today (shop time) through the booking horizon. */
export function bookableDates(settings: Pick<BookingSettings, "bookingHorizonDays">, now = new Date()): ShopDate[] {
  const today = toShopDate(now);
  return Array.from({ length: Math.max(1, settings.bookingHorizonDays) }, (_, i) => addShopDays(today, i));
}

/**
 * Active services for the given slugs, in menu order, with totals.
 * Returns null if any slug is unknown or inactive (PRD §4.7: inactive services
 * cannot be booked).
 */
export async function resolveServices(slugs: string[]) {
  if (slugs.length === 0) return null;
  const services = await db.service.findMany({
    where: { slug: { in: slugs }, isActive: true },
    orderBy: { sortOrder: "asc" },
    select: { id: true, slug: true, name: true, durationMinutes: true, price: true },
  });
  if (services.length !== slugs.length) return null;
  return {
    services,
    totalDuration: services.reduce((sum, s) => sum + s.durationMinutes, 0),
    totalPrice: services.reduce((sum, s) => sum + s.price, 0),
  };
}

export type ResolvedServices = NonNullable<Awaited<ReturnType<typeof resolveServices>>>;

/** Active barbers who perform every one of `serviceIds`, in display order. */
export async function getEligibleBarbers(serviceIds: string[]) {
  return db.barber.findMany({
    where: {
      isActive: true,
      user: { isActive: true },
      AND: serviceIds.map((serviceId) => ({ services: { some: { serviceId } } })),
    },
    orderBy: { sortOrder: "asc" },
    select: {
      id: true,
      slug: true,
      title: true,
      photoUrl: true,
      specialties: true,
      yearsExperience: true,
      userId: true,
      user: { select: { name: true } },
    },
  });
}

export type EligibleBarber = Awaited<ReturnType<typeof getEligibleBarbers>>[number];

async function loadBarberInputs(
  barberIds: string[],
  from: Date,
  to: Date,
  excludeAppointmentId?: string,
): Promise<BarberAvailabilityInput[]> {
  const [schedules, breaks, timeOff, appointments] = await Promise.all([
    db.barberSchedule.findMany({
      where: { barberId: { in: barberIds }, isActive: true },
      select: { barberId: true, dayOfWeek: true, startMinute: true, endMinute: true },
    }),
    db.barberBreak.findMany({
      where: { barberId: { in: barberIds } },
      select: { barberId: true, dayOfWeek: true, startMinute: true, endMinute: true },
    }),
    db.barberTimeOff.findMany({
      where: { barberId: { in: barberIds }, startAt: { lt: to }, endAt: { gt: from } },
      select: { barberId: true, startAt: true, endAt: true },
    }),
    db.appointment.findMany({
      where: {
        barberId: { in: barberIds },
        status: { in: BLOCKING_STATUSES },
        startAt: { lt: to },
        endAt: { gt: from },
        ...(excludeAppointmentId ? { id: { not: excludeAppointmentId } } : {}),
      },
      select: { barberId: true, startAt: true, endAt: true },
    }),
  ]);

  return barberIds.map((barberId) => ({
    barberId,
    shifts: schedules.filter((s) => s.barberId === barberId),
    breaks: breaks.filter((b) => b.barberId === barberId),
    busy: [...timeOff, ...appointments]
      .filter((x) => x.barberId === barberId)
      .map((x) => ({ start: x.startAt.getTime(), end: x.endAt.getTime() })),
  }));
}

export type AvailabilityQuery = {
  barberIds: string[];
  durationMinutes: number;
  dates: ShopDate[];
  /** Ignore this appointment's own time (rescheduling). */
  excludeAppointmentId?: string;
  settings?: BookingSettings;
  now?: Date;
};

/** Bookable slots per date for the given barbers. Dates outside the horizon get none. */
export async function getAvailability(query: AvailabilityQuery): Promise<Map<ShopDate, Slot[]>> {
  const settings = query.settings ?? (await getBookingSettings());
  const now = query.now ?? new Date();
  const allowed = new Set(bookableDates(settings, now));
  const dates = [...new Set(query.dates)].filter((d) => allowed.has(d)).sort();
  const result = new Map<ShopDate, Slot[]>(query.dates.map((d) => [d, []]));
  if (dates.length === 0 || query.barberIds.length === 0) return result;

  const from = shopDateTime(dates[0], 0);
  const to = shopDateTime(dates[dates.length - 1], 24 * 60);
  const [inputs, hours] = await Promise.all([
    loadBarberInputs(query.barberIds, from, to, query.excludeAppointmentId),
    getOperatingHours(),
  ]);
  const rules = {
    durationMinutes: query.durationMinutes,
    slotIntervalMinutes: settings.slotIntervalMinutes,
    earliestStart: now.getTime() + settings.minNoticeMinutes * 60_000,
  };
  for (const date of dates) result.set(date, daySlots(date, inputs, hours, rules));
  return result;
}

/** Earliest slot per barber across the given dates (for "next available" hints). */
export function firstSlotPerBarber(availability: Map<ShopDate, Slot[]>): Map<string, Slot> {
  const out = new Map<string, Slot>();
  const dates = [...availability.keys()].sort();
  for (const date of dates) {
    for (const slot of availability.get(date) ?? []) {
      for (const id of slot.barberIds) if (!out.has(id)) out.set(id, slot);
    }
  }
  return out;
}

export type { Slot };

/** A bookable barber by slug, with the services they offer (for preselection). */
export async function getBookableBarberBySlug(slug: string) {
  const barber = await db.barber.findFirst({
    where: { slug, isActive: true, user: { isActive: true } },
    select: {
      id: true,
      slug: true,
      user: { select: { name: true } },
      services: { where: { service: { isActive: true } }, select: { service: { select: { slug: true } } } },
    },
  });
  if (!barber) return null;
  return {
    id: barber.id,
    slug: barber.slug,
    name: barber.user.name,
    serviceSlugs: barber.services.map((s) => s.service.slug),
  };
}

import "server-only";
import { db } from "@/server/db";
import { isBookingOverlapError, isUniqueViolation } from "@/server/db-errors";
import { bookingLimits } from "@/config/site";
import { generateBookingReference } from "@/lib/reference";
import { formatDuration, formatInShopTz } from "@/lib/format";
import { hhmmToMinute, shopDateTime, type ShopDate } from "@/lib/time";
import { ANY_BARBER } from "@/lib/validation/booking";
import type { AppointmentStatus } from "@/generated/prisma/enums";
import type { Prisma } from "@/generated/prisma/client";
import {
  BLOCKING_STATUSES,
  getAvailability,
  getBookingSettings,
  getEligibleBarbers,
  resolveServices,
} from "./availability";
import { CUSTOMER_EDITABLE_STATUSES, TransitionError, transitionAppointment } from "./appointment-status";
import { notify } from "./notifications";

/**
 * Booking engine (PRD §4.3–4.4). The UI never decides availability: every
 * write re-checks it here, and the database has the final word through the
 * `appointments_no_overlap` EXCLUDE constraint, so two concurrent requests for
 * the same barber and time can never both commit (TC-004).
 */

export type BookingErrorCode =
  | "INVALID"
  | "UNAVAILABLE"
  | "SLOT_TAKEN"
  | "LIMIT"
  | "CUSTOMER_OVERLAP"
  | "NOT_FOUND"
  | "POLICY"
  | "CONFLICT";

export class BookingError extends Error {
  constructor(
    public readonly code: BookingErrorCode,
    message: string,
  ) {
    super(message);
    this.name = "BookingError";
  }
}

const UPCOMING_STATUSES: AppointmentStatus[] = ["PENDING", "CONFIRMED", "CHECKED_IN", "IN_PROGRESS"];
const REFERENCE_ATTEMPTS = 4;

type Tx = Prisma.TransactionClient;

/**
 * Serialise booking writes per customer for the rest of the transaction, so the
 * per-customer checks below (limit, own overlap) cannot be raced from two tabs.
 */
async function lockCustomer(tx: Tx, customerId: string): Promise<void> {
  await tx.$queryRaw`SELECT 1 AS locked FROM (SELECT pg_advisory_xact_lock(hashtext(${customerId}::text))) AS l`;
}

async function assertCustomerCanHold(
  tx: Tx,
  customerId: string,
  window: { startAt: Date; endAt: Date },
  now: Date,
  excludeAppointmentId?: string,
  enforceLimit = true,
): Promise<void> {
  const exclude = excludeAppointmentId ? { id: { not: excludeAppointmentId } } : {};
  if (!excludeAppointmentId && enforceLimit) {
    const upcoming = await tx.appointment.count({
      where: { customerId, status: { in: UPCOMING_STATUSES }, endAt: { gt: now } },
    });
    if (upcoming >= bookingLimits.maxUpcomingPerCustomer) {
      throw new BookingError(
        "LIMIT",
        `You already have ${upcoming} upcoming bookings. Complete or cancel one before booking another.`,
      );
    }
  }
  const clash = await tx.appointment.findFirst({
    where: {
      customerId,
      status: { in: UPCOMING_STATUSES },
      startAt: { lt: window.endAt },
      endAt: { gt: window.startAt },
      ...exclude,
    },
    select: { reference: true },
  });
  if (clash) {
    throw new BookingError("CUSTOMER_OVERLAP", `You already have a booking at this time (${clash.reference}).`);
  }
}

// ───────────────────────────── Create ─────────────────────────────

export type CreateBookingParams = {
  customerId: string;
  services: string[];
  /** Barber slug, or "any" for Any Available Barber (BK-003). */
  barber: string;
  date: ShopDate;
  time: string;
  notes?: string;
};

/** Online booking by a signed-in customer (BK-007). */
export async function createBooking(params: CreateBookingParams, now = new Date()): Promise<{ reference: string }> {
  return bookAppointment(
    {
      services: params.services,
      barber: params.barber,
      date: params.date,
      time: params.time,
      notes: params.notes,
      customerId: params.customerId,
      guest: null,
      source: "ONLINE",
      actorId: params.customerId,
      staff: false,
    },
    now,
  );
}

export type StaffBookingParams = {
  actorId: string;
  source: "WALK_IN" | "STAFF";
  /** Existing customer account, or null with guest details for walk-ins without an account. */
  customerId: string | null;
  guest: { name: string; phone: string | null } | null;
  services: string[];
  barber: string;
  date: ShopDate;
  time: string;
  notes?: string;
};

/**
 * Booking created by staff (PRD §13: walk-ins go into the same schedule).
 * Same availability rules and the same overlap constraint, but no minimum
 * notice, no per-customer cap and always Confirmed.
 */
export async function createStaffBooking(params: StaffBookingParams, now = new Date()): Promise<{ reference: string }> {
  if (!params.customerId && !params.guest?.name) {
    throw new BookingError("INVALID", "Choose a customer or enter the guest's name.");
  }
  return bookAppointment({ ...params, staff: true }, now);
}

type BookInput = {
  services: string[];
  barber: string;
  date: ShopDate;
  time: string;
  notes?: string;
  customerId: string | null;
  guest: { name: string; phone: string | null } | null;
  source: "ONLINE" | "WALK_IN" | "STAFF";
  actorId: string;
  staff: boolean;
};

async function bookAppointment(params: BookInput, now: Date): Promise<{ reference: string }> {
  const stored = await getBookingSettings();
  // Staff may fill any free slot from now on; customers need the minimum notice.
  const settings = params.staff ? { ...stored, minNoticeMinutes: 0 } : stored;

  const resolved = await resolveServices(params.services);
  if (!resolved) {
    throw new BookingError("INVALID", "One of the selected services is no longer available. Please choose again.");
  }
  if (!params.staff && resolved.totalDuration > bookingLimits.maxBookingMinutes) {
    throw new BookingError(
      "INVALID",
      `Online bookings can be up to ${formatDuration(bookingLimits.maxBookingMinutes)}. Please book fewer services.`,
    );
  }

  const eligible = await getEligibleBarbers(resolved.services.map((s) => s.id));
  const candidates = params.barber === ANY_BARBER ? eligible : eligible.filter((b) => b.slug === params.barber);
  if (candidates.length === 0) {
    throw new BookingError("UNAVAILABLE", "This barber doesn't offer all of the selected services.");
  }

  const minute = hhmmToMinute(params.time);
  const startAt = shopDateTime(params.date, minute);
  const endAt = new Date(startAt.getTime() + resolved.totalDuration * 60_000);
  // Early, friendlier answer for the customer's own limits; repeated under a lock below.
  if (params.customerId) {
    await assertCustomerCanHold(db, params.customerId, { startAt, endAt }, now, undefined, !params.staff);
  }

  // Server-side revalidation at confirmation time (PRD §4.4).
  const availability = await getAvailability({
    barberIds: candidates.map((b) => b.id),
    durationMinutes: resolved.totalDuration,
    dates: [params.date],
    settings,
    now,
  });
  const slot = availability.get(params.date)?.find((s) => s.minute === minute);
  if (!slot) {
    throw new BookingError("SLOT_TAKEN", "Sorry, that time is no longer available. Please choose another slot.");
  }

  let free = candidates.filter((b) => slot.barberIds.includes(b.id));
  if (params.barber === ANY_BARBER && free.length > 1) free = await orderByDailyLoad(free, params.date);

  const status: AppointmentStatus = params.staff || settings.autoConfirm ? "CONFIRMED" : "PENDING";

  for (const barber of free) {
    try {
      return await insertAppointment({
        ...params,
        barber,
        startAt,
        endAt,
        status,
        services: resolved.services,
        totalPrice: resolved.totalPrice,
        totalDuration: resolved.totalDuration,
        now,
      });
    } catch (error) {
      // Someone else committed an overlapping booking for this barber first.
      if (isBookingOverlapError(error)) continue;
      throw error;
    }
  }
  throw new BookingError("SLOT_TAKEN", "Sorry, that time was just booked by someone else. Please choose another slot.");
}

/** For "any barber": spread the work by preferring whoever has fewer bookings that day. */
async function orderByDailyLoad<T extends { id: string }>(barbers: T[], date: ShopDate): Promise<T[]> {
  const counts = await db.appointment.groupBy({
    by: ["barberId"],
    where: {
      barberId: { in: barbers.map((b) => b.id) },
      status: { in: BLOCKING_STATUSES },
      startAt: { gte: shopDateTime(date, 0), lt: shopDateTime(date, 24 * 60) },
    },
    _count: { _all: true },
  });
  const load = new Map(counts.map((c) => [c.barberId, c._count._all]));
  return [...barbers].sort((a, b) => (load.get(a.id) ?? 0) - (load.get(b.id) ?? 0));
}

type InsertInput = Omit<BookInput, "barber" | "services"> & {
  barber: { id: string; userId: string; user: { name: string } };
  startAt: Date;
  endAt: Date;
  status: AppointmentStatus;
  services: { id: string; name: string; price: number; durationMinutes: number }[];
  totalPrice: number;
  totalDuration: number;
  now: Date;
};

const SOURCE_NOTE = { ONLINE: "Booked online", WALK_IN: "Walk-in added by staff", STAFF: "Booked by staff" } as const;

async function insertAppointment(input: InsertInput): Promise<{ reference: string }> {
  for (let attempt = 1; ; attempt++) {
    const reference = generateBookingReference();
    try {
      await db.$transaction(async (tx) => {
        if (input.customerId) {
          await lockCustomer(tx, input.customerId);
          await assertCustomerCanHold(tx, input.customerId, input, input.now, undefined, !input.staff);
        }

        await tx.appointment.create({
          data: {
            reference,
            customerId: input.customerId,
            guestName: input.customerId ? null : (input.guest?.name ?? null),
            guestPhone: input.customerId ? null : (input.guest?.phone ?? null),
            barberId: input.barber.id,
            startAt: input.startAt,
            endAt: input.endAt,
            status: input.status,
            source: input.source,
            totalPrice: input.totalPrice,
            totalDuration: input.totalDuration,
            customerNotes: input.notes ?? null,
            createdById: input.actorId,
            // Price/duration snapshots (PRD §4.7).
            items: {
              create: input.services.map((s, i) => ({
                serviceId: s.id,
                serviceName: s.name,
                price: s.price,
                durationMinutes: s.durationMinutes,
                sortOrder: i,
              })),
            },
            statusHistory: {
              create: { fromStatus: null, toStatus: input.status, changedById: input.actorId, note: SOURCE_NOTE[input.source] },
            },
          },
        });

        const when = `${formatInShopTz(input.startAt, "EEE d MMM, HH:mm")} WIB`;
        const confirmed = input.status === "CONFIRMED";
        const type = confirmed ? ("BOOKING_CONFIRMED" as const) : ("BOOKING_PENDING" as const);
        await notify(tx, [
          ...(input.customerId
            ? [
                {
                  userId: input.customerId,
                  type,
                  title: confirmed ? "Booking confirmed" : "Booking received",
                  body: `${reference} · ${when} with ${input.barber.user.name}.`,
                  link: `/account/appointments/${reference}`,
                },
              ]
            : []),
          ...(input.barber.userId !== input.actorId
            ? [
                {
                  userId: input.barber.userId,
                  type,
                  title: input.source === "WALK_IN" ? "Walk-in added" : "New booking",
                  body: `${reference} · ${when} · ${input.services.map((s) => s.name).join(" + ")}.`,
                  link: `/barber/appointments/${reference}`,
                },
              ]
            : []),
        ]);
      });
      return { reference };
    } catch (error) {
      if (isUniqueViolation(error, "reference") && attempt < REFERENCE_ATTEMPTS) continue;
      throw error;
    }
  }
}

// ───────────────────── Customer self-service ─────────────────────

async function loadOwnEditable(customerId: string, reference: string, now: Date) {
  const appointment = await db.appointment.findFirst({
    where: { reference, customerId },
    select: {
      id: true,
      reference: true,
      status: true,
      startAt: true,
      endAt: true,
      barberId: true,
      totalDuration: true,
      barber: { select: { userId: true, user: { select: { name: true } } } },
    },
  });
  if (!appointment) throw new BookingError("NOT_FOUND", "Booking not found.");
  if (!CUSTOMER_EDITABLE_STATUSES.includes(appointment.status)) {
    throw new BookingError("POLICY", "This booking can no longer be changed online.");
  }
  const settings = await getBookingSettings();
  const cutoffMs = settings.cancellationCutoffMinutes * 60_000;
  if (appointment.startAt.getTime() - now.getTime() < cutoffMs) {
    throw new BookingError(
      "POLICY",
      `Bookings can be changed online up to ${formatDuration(settings.cancellationCutoffMinutes)} before the start time. Please contact the shop.`,
    );
  }
  return { appointment, settings };
}

/** Whether a customer may still cancel/reschedule online (for showing the buttons). */
export function isCustomerEditable(
  appointment: { status: AppointmentStatus; startAt: Date },
  cancellationCutoffMinutes: number,
  now = new Date(),
): boolean {
  return (
    CUSTOMER_EDITABLE_STATUSES.includes(appointment.status) &&
    appointment.startAt.getTime() - now.getTime() >= cancellationCutoffMinutes * 60_000
  );
}

/** BK-009 / TC-008: cancel within policy. The slot is free once this commits. */
export async function cancelBooking(
  params: { customerId: string; reference: string; reason?: string },
  now = new Date(),
): Promise<void> {
  const { appointment } = await loadOwnEditable(params.customerId, params.reference, now);
  try {
    await db.$transaction(async (tx) => {
      await transitionAppointment(tx, {
        appointmentId: appointment.id,
        from: appointment.status,
        to: "CANCELLED",
        actorId: params.customerId,
        note: "Cancelled by customer",
        cancelReason: params.reason,
        at: now,
      });
      const when = `${formatInShopTz(appointment.startAt, "EEE d MMM, HH:mm")} WIB`;
      await notify(tx, [
        {
          userId: params.customerId,
          type: "BOOKING_CANCELLED",
          title: "Booking cancelled",
          body: `${appointment.reference} · ${when} has been cancelled.`,
          link: `/account/appointments/${appointment.reference}`,
        },
        {
          userId: appointment.barber.userId,
          type: "BOOKING_CANCELLED",
          title: "Booking cancelled",
          body: `${appointment.reference} · ${when} was cancelled by the customer.`,
          link: `/barber/appointments/${appointment.reference}`,
        },
      ]);
    });
  } catch (error) {
    if (error instanceof TransitionError) throw new BookingError("CONFLICT", error.message);
    throw error;
  }
}

/** BK-010: move a booking to another free slot with the same barber and services. */
export async function rescheduleBooking(
  params: { customerId: string; reference: string; date: ShopDate; time: string },
  now = new Date(),
): Promise<void> {
  const { appointment, settings } = await loadOwnEditable(params.customerId, params.reference, now);
  const minute = hhmmToMinute(params.time);
  const startAt = shopDateTime(params.date, minute);
  if (startAt.getTime() === appointment.startAt.getTime()) {
    throw new BookingError("INVALID", "That is your current time. Pick a different slot.");
  }

  const availability = await getAvailability({
    barberIds: [appointment.barberId],
    durationMinutes: appointment.totalDuration,
    dates: [params.date],
    excludeAppointmentId: appointment.id,
    settings,
    now,
  });
  if (!availability.get(params.date)?.some((s) => s.minute === minute)) {
    throw new BookingError("SLOT_TAKEN", "Sorry, that time is no longer available. Please choose another slot.");
  }

  const endAt = new Date(startAt.getTime() + appointment.totalDuration * 60_000);
  const from = `${formatInShopTz(appointment.startAt, "EEE d MMM, HH:mm")}`;
  const to = `${formatInShopTz(startAt, "EEE d MMM, HH:mm")}`;

  try {
    await db.$transaction(async (tx) => {
      await lockCustomer(tx, params.customerId);
      await assertCustomerCanHold(tx, params.customerId, { startAt, endAt }, now, appointment.id);

      const { count } = await tx.appointment.updateMany({
        where: { id: appointment.id, status: appointment.status, startAt: appointment.startAt },
        data: { startAt, endAt },
      });
      if (count !== 1) {
        throw new BookingError("CONFLICT", "This booking was just updated. Refresh and try again.");
      }
      await tx.appointmentStatusHistory.create({
        data: {
          appointmentId: appointment.id,
          fromStatus: appointment.status,
          toStatus: appointment.status,
          changedById: params.customerId,
          note: `Rescheduled from ${from} to ${to}`,
        },
      });
      await notify(tx, [
        {
          userId: params.customerId,
          type: "BOOKING_RESCHEDULED",
          title: "Booking rescheduled",
          body: `${appointment.reference} moved to ${to} WIB.`,
          link: `/account/appointments/${appointment.reference}`,
        },
        {
          userId: appointment.barber.userId,
          type: "BOOKING_RESCHEDULED",
          title: "Booking rescheduled",
          body: `${appointment.reference} moved from ${from} to ${to} WIB.`,
          link: `/barber/appointments/${appointment.reference}`,
        },
      ]);
    });
  } catch (error) {
    if (isBookingOverlapError(error)) {
      throw new BookingError("SLOT_TAKEN", "Sorry, that time was just booked by someone else. Please choose another slot.");
    }
    throw error;
  }
}

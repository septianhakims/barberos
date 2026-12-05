import "server-only";
import { cache } from "react";
import { db } from "@/server/db";
import { addShopDays, shopDateTime, toShopDate } from "@/lib/time";
import type { AppointmentStatus } from "@/generated/prisma/enums";

/**
 * Barber workspace reads. Every query is scoped to the signed-in barber's own
 * appointments (PRD §3.1, BAR-005). Customer data is limited to what is needed
 * to serve them: first name and service preferences, no email/phone.
 */

export const getBarberForUser = cache(async (userId: string) => {
  return db.barber.findUnique({
    where: { userId },
    select: {
      id: true,
      slug: true,
      title: true,
      bio: true,
      specialties: true,
      instagram: true,
      photoUrl: true,
      isActive: true,
      schedules: { orderBy: { dayOfWeek: "asc" }, select: { dayOfWeek: true, startMinute: true, endMinute: true, isActive: true } },
      breaks: { orderBy: [{ dayOfWeek: "asc" }, { startMinute: "asc" }], select: { id: true, dayOfWeek: true, startMinute: true, endMinute: true, label: true } },
      timeOff: { where: { endAt: { gt: new Date() } }, orderBy: { startAt: "asc" }, select: { id: true, startAt: true, endAt: true, reason: true } },
      services: { select: { service: { select: { name: true } } } },
    },
  });
});

export const firstName = (a: { customer: { name: string } | null; guestName: string | null }) =>
  (a.customer?.name ?? a.guestName ?? "Guest").trim().split(/\s+/)[0];

const listSelect = {
  id: true,
  reference: true,
  startAt: true,
  endAt: true,
  status: true,
  source: true,
  guestName: true,
  customerNotes: true,
  customer: { select: { name: true } },
  items: { select: { serviceName: true }, orderBy: { sortOrder: "asc" as const } },
} as const;

const ACTIVE: AppointmentStatus[] = ["PENDING", "CONFIRMED", "CHECKED_IN", "IN_PROGRESS"];

export async function getBarberToday(barberId: string, now = new Date()) {
  const today = toShopDate(now);
  const range = { gte: shopDateTime(today, 0), lt: shopDateTime(today, 24 * 60) };
  const monthStart = shopDateTime(addShopDays(today, -29), 0);
  const [todayList, upcoming, completedMonth, rating] = await Promise.all([
    db.appointment.findMany({
      where: { barberId, startAt: range, status: { not: "CANCELLED" } },
      orderBy: { startAt: "asc" },
      select: listSelect,
    }),
    db.appointment.findMany({
      where: { barberId, startAt: { gte: range.lt }, status: { in: ACTIVE } },
      orderBy: { startAt: "asc" },
      take: 8,
      select: listSelect,
    }),
    db.appointment.count({ where: { barberId, status: "COMPLETED", startAt: { gte: monthStart } } }),
    db.review.aggregate({ where: { barberId }, _avg: { rating: true }, _count: { _all: true } }),
  ]);
  const current =
    todayList.find((a) => a.status === "IN_PROGRESS") ??
    todayList.find((a) => a.status === "CHECKED_IN") ??
    todayList.find((a) => (a.status === "CONFIRMED" || a.status === "PENDING") && a.endAt > now) ??
    null;
  return {
    today: todayList,
    upcoming,
    current,
    completedToday: todayList.filter((a) => a.status === "COMPLETED").length,
    remainingToday: todayList.filter((a) => ACTIVE.includes(a.status) && a.endAt > now).length,
    completedMonth,
    rating: { average: rating._avg.rating ?? 0, count: rating._count._all },
  };
}

export const BARBER_PAGE_SIZE = 20;

export async function listBarberAppointments(barberId: string, scope: "upcoming" | "past", page: number, now = new Date()) {
  const where =
    scope === "upcoming"
      ? { barberId, endAt: { gte: now }, status: { in: ACTIVE } }
      : { barberId, OR: [{ endAt: { lt: now } }, { status: { in: ["COMPLETED", "CANCELLED", "NO_SHOW"] as AppointmentStatus[] } }] };
  const [rows, total] = await Promise.all([
    db.appointment.findMany({
      where,
      orderBy: { startAt: scope === "upcoming" ? "asc" : "desc" },
      skip: (page - 1) * BARBER_PAGE_SIZE,
      take: BARBER_PAGE_SIZE,
      select: listSelect,
    }),
    db.appointment.count({ where }),
  ]);
  return { rows, total, pages: Math.max(1, Math.ceil(total / BARBER_PAGE_SIZE)) };
}

/** One of the barber's own appointments; another barber's reference returns null. */
export async function getBarberAppointment(barberId: string, reference: string) {
  const a = await db.appointment.findFirst({
    where: { barberId, reference },
    select: {
      ...listSelect,
      totalDuration: true,
      customerId: true,
      items: { select: { serviceName: true, durationMinutes: true }, orderBy: { sortOrder: "asc" } },
      statusHistory: { select: { fromStatus: true, toStatus: true, note: true, createdAt: true }, orderBy: { createdAt: "asc" } },
    },
  });
  if (!a) return null;
  const [notes, previousVisits] = a.customerId
    ? await Promise.all([
        db.customerNote.findMany({
          where: { customerId: a.customerId },
          orderBy: { createdAt: "desc" },
          take: 10,
          select: { id: true, body: true, createdAt: true, author: { select: { name: true } } },
        }),
        db.appointment.count({ where: { customerId: a.customerId, barberId, status: "COMPLETED", startAt: { lt: a.startAt } } }),
      ])
    : [[], 0];
  return { ...a, customerFirstName: firstName(a), notes, previousVisits };
}

/** Flattens a list row to what the barber UI shows. */
export function toBarberListItem(a: {
  id: string;
  reference: string;
  startAt: Date;
  endAt: Date;
  status: AppointmentStatus;
  source: "ONLINE" | "WALK_IN" | "STAFF";
  guestName: string | null;
  customer: { name: string } | null;
  items: { serviceName: string }[];
}) {
  return {
    id: a.id,
    reference: a.reference,
    startAt: a.startAt,
    endAt: a.endAt,
    status: a.status,
    source: a.source,
    customerName: firstName(a),
    services: a.items.map((i) => i.serviceName).join(" + "),
  };
}

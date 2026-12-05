import "server-only";
import { db } from "@/server/db";
import type { AppointmentStatus } from "@/generated/prisma/client";

/**
 * Customer-scoped reads. Every query is filtered by the caller's own user id,
 * so a customer can never read another customer's data (PRD §3.1, TC-006).
 */

export const UPCOMING_STATUSES: AppointmentStatus[] = ["PENDING", "CONFIRMED", "CHECKED_IN", "IN_PROGRESS"];

const listSelect = {
  id: true,
  reference: true,
  startAt: true,
  endAt: true,
  status: true,
  totalPrice: true,
  totalDuration: true,
  barber: { select: { slug: true, photoUrl: true, user: { select: { name: true } } } },
  items: { select: { serviceName: true }, orderBy: { sortOrder: "asc" as const } },
} as const;

export async function getUpcomingAppointments(customerId: string) {
  return db.appointment.findMany({
    where: { customerId, status: { in: UPCOMING_STATUSES }, endAt: { gte: new Date() } },
    orderBy: { startAt: "asc" },
    select: listSelect,
  });
}

export const HISTORY_PAGE_SIZE = 10;

export async function getAppointmentHistory(customerId: string, page: number) {
  const now = new Date();
  const where = {
    customerId,
    OR: [
      { status: { in: ["COMPLETED", "CANCELLED", "NO_SHOW"] as AppointmentStatus[] } },
      { endAt: { lt: now } },
    ],
  };
  const [rows, total] = await Promise.all([
    db.appointment.findMany({
      where,
      orderBy: { startAt: "desc" },
      skip: (page - 1) * HISTORY_PAGE_SIZE,
      take: HISTORY_PAGE_SIZE,
      select: listSelect,
    }),
    db.appointment.count({ where }),
  ]);
  return { rows, total, pages: Math.max(1, Math.ceil(total / HISTORY_PAGE_SIZE)) };
}

export async function getCustomerStats(customerId: string) {
  const [visits, spent] = await Promise.all([
    db.appointment.count({ where: { customerId, status: "COMPLETED" } }),
    db.transaction.aggregate({
      where: { status: "PAID", appointment: { customerId } },
      _sum: { total: true },
    }),
  ]);
  return { visits, spent: spent._sum.total ?? 0 };
}

/** One appointment by reference, only if it belongs to `customerId`; otherwise null. */
export async function getOwnAppointment(customerId: string, reference: string) {
  return db.appointment.findFirst({
    where: { reference, customerId },
    select: {
      ...listSelect,
      barberId: true,
      customerNotes: true,
      createdAt: true,
      cancelledAt: true,
      cancelReason: true,
      items: {
        select: { serviceName: true, price: true, durationMinutes: true },
        orderBy: { sortOrder: "asc" },
      },
      transaction: { select: { status: true, method: true, total: true, receiptNumber: true, paidAt: true } },
      statusHistory: {
        select: { fromStatus: true, toStatus: true, note: true, createdAt: true },
        orderBy: { createdAt: "asc" },
      },
    },
  });
}

export type CustomerAppointmentListItem = Awaited<ReturnType<typeof getUpcomingAppointments>>[number];

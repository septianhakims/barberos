import "server-only";
import { db } from "@/server/db";
import { addShopDays, shopDateTime, toShopDate, type ShopDate } from "@/lib/time";
import type { AppointmentStatus, PaymentMethod, PaymentStatus, Role } from "@/generated/prisma/enums";
import type { Prisma } from "@/generated/prisma/client";

/**
 * Read models for the admin dashboard. Every number is computed from persisted
 * data (PRD §12). Callers must have checked the ADMIN/SUPER_ADMIN role.
 *
 * Revenue = paid transactions by payment time, net of refunds.
 */

export const PAGE_SIZE = 20;

const dayRange = (date: ShopDate) => ({ gte: shopDateTime(date, 0), lt: shopDateTime(date, 24 * 60) });
const pages = (total: number) => Math.max(1, Math.ceil(total / PAGE_SIZE));
const REVENUE_STATUSES: PaymentStatus[] = ["PAID", "REFUNDED"];

export const customerDisplayName = (a: { customer: { name: string } | null; guestName: string | null }) =>
  a.customer?.name ?? a.guestName ?? "Guest";

// ───────────────────────────── Dashboard ─────────────────────────────

export async function getAdminDashboard(now = new Date()) {
  const today = toShopDate(now);
  const todayRange = dayRange(today);
  const monthStart = shopDateTime(addShopDays(today, -29), 0);

  const [todayCount, pending, revenueToday, customers, recentTransactions, queue, popular, performance, ratings] =
    await Promise.all([
      db.appointment.count({ where: { startAt: todayRange, status: { notIn: ["CANCELLED"] } } }),
      db.appointment.count({ where: { status: "PENDING", startAt: { gte: now } } }),
      db.transaction.aggregate({
        where: { status: { in: REVENUE_STATUSES }, paidAt: todayRange },
        _sum: { total: true, refundedAmount: true },
      }),
      db.user.count({ where: { role: "CUSTOMER" } }),
      db.transaction.findMany({
        where: { status: { in: REVENUE_STATUSES } },
        orderBy: { paidAt: "desc" },
        take: 6,
        select: {
          id: true,
          receiptNumber: true,
          total: true,
          method: true,
          status: true,
          paidAt: true,
          appointment: { select: { reference: true, guestName: true, customer: { select: { name: true } } } },
        },
      }),
      db.appointment.findMany({
        where: { startAt: todayRange, status: { notIn: ["CANCELLED"] } },
        orderBy: { startAt: "asc" },
        select: {
          id: true,
          reference: true,
          startAt: true,
          endAt: true,
          status: true,
          guestName: true,
          customer: { select: { name: true } },
          barber: { select: { user: { select: { name: true } } } },
          items: { select: { serviceName: true }, orderBy: { sortOrder: "asc" } },
        },
      }),
      db.appointmentItem.groupBy({
        by: ["serviceId", "serviceName"],
        where: { appointment: { startAt: { gte: monthStart, lt: todayRange.lt }, status: { notIn: ["CANCELLED", "NO_SHOW"] } } },
        _count: { _all: true },
        _sum: { price: true },
        orderBy: { _count: { serviceId: "desc" } },
        take: 6,
      }),
      db.appointment.groupBy({
        by: ["barberId", "status"],
        where: { startAt: { gte: monthStart, lt: todayRange.lt } },
        _count: { _all: true },
        _sum: { totalPrice: true },
      }),
      db.review.groupBy({ by: ["barberId"], _avg: { rating: true }, _count: { _all: true } }),
    ]);

  const barbers = await db.barber.findMany({
    orderBy: { sortOrder: "asc" },
    select: { id: true, isActive: true, user: { select: { name: true } } },
  });
  const ratingMap = new Map(ratings.map((r) => [r.barberId, r._avg.rating ?? 0]));
  const barberPerformance = barbers.map((b) => {
    const rows = performance.filter((p) => p.barberId === b.id);
    const count = (s: AppointmentStatus) => rows.find((r) => r.status === s)?._count._all ?? 0;
    const completed = count("COMPLETED");
    const noShow = count("NO_SHOW");
    return {
      id: b.id,
      name: b.user.name,
      isActive: b.isActive,
      completed,
      noShow,
      cancelled: count("CANCELLED"),
      revenue: rows.find((r) => r.status === "COMPLETED")?._sum.totalPrice ?? 0,
      rating: ratingMap.get(b.id) ?? 0,
    };
  });

  return {
    today,
    kpis: {
      todayCount,
      pending,
      revenueToday: (revenueToday._sum.total ?? 0) - (revenueToday._sum.refundedAmount ?? 0),
      customers,
    },
    recentTransactions,
    queue,
    popularServices: popular.map((p) => ({ name: p.serviceName, count: p._count._all, revenue: p._sum.price ?? 0 })),
    barberPerformance,
  };
}

// ───────────────────────────── Appointments ─────────────────────────────

export type AppointmentFilters = {
  date?: ShopDate | null;
  barberId?: string | null;
  status?: AppointmentStatus | null;
  q?: string | null;
  page: number;
};

export async function listAppointments(f: AppointmentFilters) {
  const q = f.q?.trim();
  const where: Prisma.AppointmentWhereInput = {
    ...(f.date ? { startAt: dayRange(f.date) } : {}),
    ...(f.barberId ? { barberId: f.barberId } : {}),
    ...(f.status ? { status: f.status } : {}),
    ...(q
      ? {
          OR: [
            { reference: { contains: q, mode: "insensitive" } },
            { guestName: { contains: q, mode: "insensitive" } },
            { customer: { name: { contains: q, mode: "insensitive" } } },
            { customer: { email: { contains: q, mode: "insensitive" } } },
            { customer: { phone: { contains: q } } },
          ],
        }
      : {}),
  };
  const [rows, total] = await Promise.all([
    db.appointment.findMany({
      where,
      // A single day reads like a queue; anything wider shows the newest first.
      orderBy: { startAt: f.date ? "asc" : "desc" },
      skip: (f.page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
      select: {
        id: true,
        reference: true,
        startAt: true,
        endAt: true,
        status: true,
        source: true,
        totalPrice: true,
        guestName: true,
        customer: { select: { name: true } },
        barber: { select: { user: { select: { name: true } } } },
        items: { select: { serviceName: true }, orderBy: { sortOrder: "asc" } },
        transaction: { select: { status: true } },
      },
    }),
    db.appointment.count({ where }),
  ]);
  return { rows, total, pages: pages(total) };
}

export async function getStaffAppointment(reference: string) {
  return db.appointment.findUnique({
    where: { reference },
    select: {
      id: true,
      reference: true,
      startAt: true,
      endAt: true,
      status: true,
      source: true,
      totalPrice: true,
      totalDuration: true,
      customerNotes: true,
      cancelReason: true,
      cancelledAt: true,
      checkedInAt: true,
      startedAt: true,
      completedAt: true,
      createdAt: true,
      guestName: true,
      guestPhone: true,
      customerId: true,
      customer: { select: { id: true, name: true, email: true, phone: true } },
      barber: { select: { id: true, slug: true, userId: true, user: { select: { name: true } } } },
      createdBy: { select: { name: true } },
      items: { select: { serviceName: true, price: true, durationMinutes: true }, orderBy: { sortOrder: "asc" } },
      statusHistory: {
        select: { fromStatus: true, toStatus: true, note: true, createdAt: true, changedBy: { select: { name: true } } },
        orderBy: { createdAt: "asc" },
      },
      transaction: {
        select: {
          id: true,
          receiptNumber: true,
          subtotal: true,
          discount: true,
          total: true,
          method: true,
          status: true,
          paymentRef: true,
          paidAt: true,
          refundedAmount: true,
          refundedAt: true,
          refundReason: true,
          notes: true,
          recordedBy: { select: { name: true } },
        },
      },
      review: { select: { rating: true, comment: true } },
    },
  });
}

export type StaffAppointment = NonNullable<Awaited<ReturnType<typeof getStaffAppointment>>>;

/** Active barbers + services for staff booking forms and filters. */
export async function getBookingOptions() {
  const [barbers, services] = await Promise.all([
    db.barber.findMany({
      where: { isActive: true, user: { isActive: true } },
      orderBy: { sortOrder: "asc" },
      select: { id: true, slug: true, user: { select: { name: true } }, services: { select: { service: { select: { slug: true } } } } },
    }),
    db.service.findMany({
      where: { isActive: true },
      orderBy: { sortOrder: "asc" },
      select: { slug: true, name: true, durationMinutes: true, price: true },
    }),
  ]);
  return {
    barbers: barbers.map((b) => ({ id: b.id, slug: b.slug, name: b.user.name, serviceSlugs: b.services.map((s) => s.service.slug) })),
    services,
  };
}

export async function getBarberFilterOptions() {
  const rows = await db.barber.findMany({ orderBy: { sortOrder: "asc" }, select: { id: true, user: { select: { name: true } } } });
  return rows.map((b) => ({ id: b.id, name: b.user.name }));
}

// ───────────────────────────── Catalog ─────────────────────────────

export async function listServicesAdmin() {
  const [services, categories, usage] = await Promise.all([
    db.service.findMany({
      orderBy: [{ isActive: "desc" }, { sortOrder: "asc" }],
      select: {
        id: true,
        slug: true,
        name: true,
        description: true,
        durationMinutes: true,
        price: true,
        isActive: true,
        isFeatured: true,
        sortOrder: true,
        categoryId: true,
        category: { select: { name: true } },
        _count: { select: { barbers: true } },
      },
    }),
    db.serviceCategory.findMany({ orderBy: { sortOrder: "asc" }, select: { id: true, name: true } }),
    db.appointmentItem.groupBy({ by: ["serviceId"], _count: { _all: true } }),
  ]);
  const used = new Map(usage.map((u) => [u.serviceId, u._count._all]));
  return { services: services.map((s) => ({ ...s, bookings: used.get(s.id) ?? 0 })), categories };
}

export async function listBarbersAdmin() {
  const now = new Date();
  const [barbers, upcoming] = await Promise.all([
    db.barber.findMany({
      orderBy: { sortOrder: "asc" },
      select: {
        id: true,
        slug: true,
        title: true,
        photoUrl: true,
        isActive: true,
        user: { select: { name: true, email: true, isActive: true } },
        _count: { select: { services: true } },
        schedules: { where: { isActive: true }, select: { dayOfWeek: true } },
      },
    }),
    db.appointment.groupBy({
      by: ["barberId"],
      where: { status: { in: ["PENDING", "CONFIRMED"] }, startAt: { gt: now } },
      _count: { _all: true },
    }),
  ]);
  const map = new Map(upcoming.map((u) => [u.barberId, u._count._all]));
  return barbers.map((b) => ({ ...b, upcoming: map.get(b.id) ?? 0 }));
}

export async function getBarberAdmin(id: string) {
  return db.barber.findUnique({
    where: { id },
    select: {
      id: true,
      slug: true,
      title: true,
      bio: true,
      specialties: true,
      photoUrl: true,
      instagram: true,
      yearsExperience: true,
      sortOrder: true,
      isActive: true,
      user: { select: { id: true, name: true, email: true, phone: true, isActive: true } },
      services: { select: { serviceId: true } },
      schedules: { select: { dayOfWeek: true, startMinute: true, endMinute: true, isActive: true } },
      breaks: { orderBy: [{ dayOfWeek: "asc" }, { startMinute: "asc" }], select: { id: true, dayOfWeek: true, startMinute: true, endMinute: true, label: true } },
      timeOff: {
        where: { endAt: { gt: new Date() } },
        orderBy: { startAt: "asc" },
        select: { id: true, startAt: true, endAt: true, reason: true },
      },
    },
  });
}

export async function getAllServicesBrief() {
  return db.service.findMany({
    orderBy: [{ isActive: "desc" }, { sortOrder: "asc" }],
    select: { id: true, name: true, isActive: true, durationMinutes: true },
  });
}

// ───────────────────────────── Customers ─────────────────────────────

export async function listCustomers({ q, page }: { q?: string | null; page: number }) {
  const term = q?.trim();
  const where: Prisma.UserWhereInput = {
    role: "CUSTOMER",
    ...(term
      ? {
          OR: [
            { name: { contains: term, mode: "insensitive" } },
            { email: { contains: term, mode: "insensitive" } },
            { phone: { contains: term.replace(/^0/, "") } },
          ],
        }
      : {}),
  };
  const [rows, total] = await Promise.all([
    db.user.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
      select: { id: true, name: true, email: true, phone: true, isActive: true, createdAt: true },
    }),
    db.user.count({ where }),
  ]);
  const ids = rows.map((r) => r.id);
  const [visits, spent, last] = await Promise.all([
    db.appointment.groupBy({ by: ["customerId"], where: { customerId: { in: ids }, status: "COMPLETED" }, _count: { _all: true } }),
    customerSpend(ids),
    db.appointment.groupBy({ by: ["customerId"], where: { customerId: { in: ids }, status: "COMPLETED" }, _max: { startAt: true } }),
  ]);
  const visitMap = new Map(visits.map((v) => [v.customerId, v._count._all]));
  const lastMap = new Map(last.map((v) => [v.customerId, v._max.startAt]));
  return {
    rows: rows.map((r) => ({ ...r, visits: visitMap.get(r.id) ?? 0, spent: spent.get(r.id) ?? 0, lastVisit: lastMap.get(r.id) ?? null })),
    total,
    pages: pages(total),
  };
}

async function customerSpend(customerIds: string[]): Promise<Map<string, number>> {
  if (customerIds.length === 0) return new Map();
  const rows = await db.transaction.findMany({
    where: { status: { in: REVENUE_STATUSES }, appointment: { customerId: { in: customerIds } } },
    select: { total: true, refundedAmount: true, appointment: { select: { customerId: true } } },
  });
  const out = new Map<string, number>();
  for (const r of rows) {
    const id = r.appointment.customerId;
    if (id) out.set(id, (out.get(id) ?? 0) + r.total - r.refundedAmount);
  }
  return out;
}

export async function getCustomerAdmin(id: string) {
  const customer = await db.user.findFirst({
    where: { id, role: "CUSTOMER" },
    select: {
      id: true,
      name: true,
      email: true,
      phone: true,
      isActive: true,
      createdAt: true,
      lastLoginAt: true,
      notesAboutMe: {
        orderBy: { createdAt: "desc" },
        select: { id: true, body: true, createdAt: true, author: { select: { name: true } } },
      },
      appointments: {
        orderBy: { startAt: "desc" },
        take: 50,
        select: {
          id: true,
          reference: true,
          startAt: true,
          status: true,
          totalPrice: true,
          barber: { select: { user: { select: { name: true } } } },
          items: { select: { serviceName: true }, orderBy: { sortOrder: "asc" } },
          transaction: { select: { status: true } },
        },
      },
    },
  });
  if (!customer) return null;
  const [visits, noShows, spent] = await Promise.all([
    db.appointment.count({ where: { customerId: id, status: "COMPLETED" } }),
    db.appointment.count({ where: { customerId: id, status: "NO_SHOW" } }),
    customerSpend([id]),
  ]);
  return { ...customer, visits, noShows, spent: spent.get(id) ?? 0 };
}

// ───────────────────────────── Transactions ─────────────────────────────

export type TransactionFilters = {
  from: ShopDate;
  to: ShopDate;
  status?: PaymentStatus | null;
  method?: PaymentMethod | null;
  q?: string | null;
  page: number;
};

export async function listTransactions(f: TransactionFilters) {
  const range = { gte: shopDateTime(f.from, 0), lt: shopDateTime(f.to, 24 * 60) };
  const q = f.q?.trim();
  // Unpaid bills have no payment time yet; they are listed by when they were opened.
  const where: Prisma.TransactionWhereInput = {
    OR: [{ paidAt: range }, { paidAt: null, createdAt: range }],
    ...(f.status ? { status: f.status } : {}),
    ...(f.method ? { method: f.method } : {}),
    ...(q
      ? {
          AND: [
            {
              OR: [
                { receiptNumber: { contains: q, mode: "insensitive" } },
                { appointment: { reference: { contains: q, mode: "insensitive" } } },
                { appointment: { customer: { name: { contains: q, mode: "insensitive" } } } },
                { appointment: { guestName: { contains: q, mode: "insensitive" } } },
              ],
            },
          ],
        }
      : {}),
  };
  const [rows, total, sums] = await Promise.all([
    db.transaction.findMany({
      where,
      orderBy: [{ paidAt: { sort: "desc", nulls: "first" } }, { createdAt: "desc" }],
      skip: (f.page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
      select: {
        id: true,
        receiptNumber: true,
        subtotal: true,
        discount: true,
        total: true,
        refundedAmount: true,
        method: true,
        status: true,
        paidAt: true,
        createdAt: true,
        appointment: {
          select: {
            reference: true,
            guestName: true,
            customer: { select: { name: true } },
            barber: { select: { user: { select: { name: true } } } },
          },
        },
      },
    }),
    db.transaction.count({ where }),
    db.transaction.groupBy({
      by: ["status"],
      where,
      _sum: { total: true, refundedAmount: true },
      _count: { _all: true },
    }),
  ]);
  const sum = (s: PaymentStatus) => sums.find((x) => x.status === s);
  const paid = sum("PAID");
  const refunded = sum("REFUNDED");
  return {
    rows,
    total,
    pages: pages(total),
    summary: {
      net:
        (paid?._sum.total ?? 0) +
        (refunded?._sum.total ?? 0) -
        (paid?._sum.refundedAmount ?? 0) -
        (refunded?._sum.refundedAmount ?? 0),
      paidCount: (paid?._count._all ?? 0) + (refunded?._count._all ?? 0),
      unpaidCount: sum("UNPAID")?._count._all ?? 0,
      unpaidTotal: sum("UNPAID")?._sum.total ?? 0,
      refunds: (paid?._sum.refundedAmount ?? 0) + (refunded?._sum.refundedAmount ?? 0),
    },
  };
}

/** Receipt data. `customerId` restricts it to that customer's own bill. */
export async function getReceipt(receiptNumber: string, customerId?: string) {
  return db.transaction.findFirst({
    where: { receiptNumber, ...(customerId ? { appointment: { customerId } } : {}) },
    select: {
      receiptNumber: true,
      subtotal: true,
      discount: true,
      total: true,
      method: true,
      status: true,
      paymentRef: true,
      paidAt: true,
      createdAt: true,
      refundedAmount: true,
      refundedAt: true,
      recordedBy: { select: { name: true } },
      appointment: {
        select: {
          reference: true,
          startAt: true,
          guestName: true,
          customer: { select: { name: true, phone: true } },
          barber: { select: { user: { select: { name: true } } } },
          items: { select: { serviceName: true, price: true, durationMinutes: true }, orderBy: { sortOrder: "asc" } },
        },
      },
    },
  });
}

export type Receipt = NonNullable<Awaited<ReturnType<typeof getReceipt>>>;

// ───────────────────────────── Reports ─────────────────────────────

export async function getReport(from: ShopDate, to: ShopDate) {
  const range = { gte: shopDateTime(from, 0), lt: shopDateTime(to, 24 * 60) };
  const [payments, appointments, items, newCustomers] = await Promise.all([
    db.transaction.findMany({
      where: { status: { in: REVENUE_STATUSES }, paidAt: range },
      select: {
        total: true,
        refundedAmount: true,
        method: true,
        paidAt: true,
        appointment: { select: { barberId: true, barber: { select: { user: { select: { name: true } } } } } },
      },
    }),
    db.appointment.groupBy({ by: ["status"], where: { startAt: range }, _count: { _all: true } }),
    db.appointmentItem.groupBy({
      by: ["serviceName"],
      where: { appointment: { status: "COMPLETED", startAt: range } },
      _count: { _all: true },
      _sum: { price: true },
      orderBy: { _sum: { price: "desc" } },
      take: 10,
    }),
    db.user.count({ where: { role: "CUSTOMER", createdAt: range } }),
  ]);

  // Daily series, including days without revenue.
  const days: ShopDate[] = [];
  for (let d = from; d <= to; d = addShopDays(d, 1)) days.push(d);
  const byDay = new Map(days.map((d) => [d, { date: d, revenue: 0, transactions: 0 }]));
  const byBarber = new Map<string, { name: string; revenue: number; transactions: number }>();
  const byMethod = new Map<string, number>();
  let gross = 0;
  let refunds = 0;

  for (const p of payments) {
    const net = p.total - p.refundedAmount;
    gross += p.total;
    refunds += p.refundedAmount;
    const day = byDay.get(toShopDate(p.paidAt!));
    if (day) {
      day.revenue += net;
      day.transactions += 1;
    }
    const b = byBarber.get(p.appointment.barberId) ?? { name: p.appointment.barber.user.name, revenue: 0, transactions: 0 };
    b.revenue += net;
    b.transactions += 1;
    byBarber.set(p.appointment.barberId, b);
    const m = p.method ?? "CASH";
    byMethod.set(m, (byMethod.get(m) ?? 0) + net);
  }

  const statusCount = (s: AppointmentStatus) => appointments.find((a) => a.status === s)?._count._all ?? 0;
  const totalAppointments = appointments.reduce((n, a) => n + a._count._all, 0);

  return {
    from,
    to,
    totals: {
      net: gross - refunds,
      gross,
      refunds,
      transactions: payments.length,
      averageTicket: payments.length ? Math.round((gross - refunds) / payments.length) : 0,
      appointments: totalAppointments,
      completed: statusCount("COMPLETED"),
      cancelled: statusCount("CANCELLED"),
      noShow: statusCount("NO_SHOW"),
      newCustomers,
    },
    daily: [...byDay.values()],
    byBarber: [...byBarber.values()].sort((a, b) => b.revenue - a.revenue),
    byMethod: [...byMethod.entries()].map(([method, revenue]) => ({ method, revenue })),
    byService: items.map((i) => ({ name: i.serviceName, count: i._count._all, revenue: i._sum.price ?? 0 })),
    byStatus: appointments.map((a) => ({ status: a.status, count: a._count._all })),
  };
}

export type Report = Awaited<ReturnType<typeof getReport>>;

// ───────────────────────────── Users & audit ─────────────────────────────

export async function listUsers({ q, role, page }: { q?: string | null; role?: Role | null; page: number }) {
  const term = q?.trim();
  const where: Prisma.UserWhereInput = {
    ...(role ? { role } : {}),
    ...(term
      ? { OR: [{ name: { contains: term, mode: "insensitive" } }, { email: { contains: term, mode: "insensitive" } }] }
      : {}),
  };
  const [rows, total] = await Promise.all([
    db.user.findMany({
      where,
      orderBy: [{ role: "asc" }, { name: "asc" }],
      skip: (page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
      select: { id: true, name: true, email: true, role: true, isActive: true, lastLoginAt: true, createdAt: true },
    }),
    db.user.count({ where }),
  ]);
  return { rows, total, pages: pages(total) };
}

export async function getRecentAudit(take = 15) {
  return db.auditLog.findMany({
    orderBy: { createdAt: "desc" },
    take,
    select: { id: true, action: true, entityType: true, metadata: true, createdAt: true, actor: { select: { name: true } } },
  });
}

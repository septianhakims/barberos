import "server-only";
import { db } from "@/server/db";
import { audit } from "@/server/audit";
import { isUniqueViolation } from "@/server/db-errors";
import { hashPassword } from "@/server/auth/password";
import { destroyAllSessionsForUser } from "@/server/auth/session";
import { hhmmToMinute, shopDateTime } from "@/lib/time";
import type { z } from "zod";
import type {
  barberProfileSchema,
  barberSelfProfileSchema,
  breakSchema,
  businessSettingsSchema,
  createBarberSchema,
  createStaffSchema,
  operatingHoursSchema,
  serviceSchema,
  timeOffSchema,
  weeklyScheduleSchema,
} from "@/lib/validation/admin";
import { BLOCKING_STATUSES } from "./availability";
import { OperationError } from "./operations";

/**
 * Management writes for the admin dashboard: catalog, barbers, schedules,
 * settings and user access. Changes to pricing, schedules and access are
 * audited (PRD §3.1). Callers must have checked the actor's role.
 */

type Out<T extends z.ZodType> = z.output<T>;

export function slugify(value: string): string {
  return value
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 90) || "item";
}

async function uniqueSlug(base: string, taken: (slug: string) => Promise<boolean>): Promise<string> {
  let slug = slugify(base);
  for (let n = 2; await taken(slug); n++) slug = `${slugify(base)}-${n}`;
  return slug;
}

// ───────────────────────────── Services ─────────────────────────────

export async function saveService(actorId: string, input: Out<typeof serviceSchema>): Promise<{ id: string }> {
  const data = {
    name: input.name,
    description: input.description,
    durationMinutes: input.durationMinutes,
    price: input.price,
    categoryId: input.categoryId,
    isActive: input.isActive,
    isFeatured: input.isFeatured,
    sortOrder: input.sortOrder,
  };

  if (input.id) {
    const before = await db.service.findUnique({ where: { id: input.id } });
    if (!before) throw new OperationError("Service not found.");
    return db.$transaction(async (tx) => {
      await tx.service.update({ where: { id: input.id }, data });
      await audit(tx, {
        actorId,
        action: "service.update",
        entityType: "service",
        entityId: before.id,
        metadata: {
          name: input.name,
          price: { from: before.price, to: input.price },
          durationMinutes: { from: before.durationMinutes, to: input.durationMinutes },
          isActive: { from: before.isActive, to: input.isActive },
        },
      });
      return { id: before.id };
    });
  }

  const slug = await uniqueSlug(input.name, async (s) => (await db.service.count({ where: { slug: s } })) > 0);
  return db.$transaction(async (tx) => {
    const created = await tx.service.create({ data: { ...data, slug } });
    await audit(tx, {
      actorId,
      action: "service.create",
      entityType: "service",
      entityId: created.id,
      metadata: { name: input.name, price: input.price, durationMinutes: input.durationMinutes },
    });
    return { id: created.id };
  });
}

export async function createCategory(actorId: string, name: string): Promise<void> {
  const slug = await uniqueSlug(name, async (s) => (await db.serviceCategory.count({ where: { slug: s } })) > 0);
  const last = await db.serviceCategory.aggregate({ _max: { sortOrder: true } });
  try {
    await db.$transaction(async (tx) => {
      const c = await tx.serviceCategory.create({ data: { name, slug, sortOrder: (last._max.sortOrder ?? 0) + 1 } });
      await audit(tx, { actorId, action: "category.create", entityType: "service_category", entityId: c.id, metadata: { name } });
    });
  } catch (error) {
    if (isUniqueViolation(error)) throw new OperationError("A category with that name already exists.");
    throw error;
  }
}

// ───────────────────────────── Barbers ─────────────────────────────

function barberData(input: Out<typeof barberProfileSchema>) {
  return {
    title: input.title,
    bio: input.bio,
    specialties: input.specialties,
    yearsExperience: input.yearsExperience,
    instagram: input.instagram,
    photoUrl: input.photoUrl,
    sortOrder: input.sortOrder,
  };
}

async function assertServicesExist(ids: string[]) {
  if (ids.length === 0) return;
  const count = await db.service.count({ where: { id: { in: ids } } });
  if (count !== ids.length) throw new OperationError("One of the selected services no longer exists.");
}

/** BAR-001: a barber is a BARBER user account plus a barber profile, created together. */
export async function createBarber(actorId: string, input: Out<typeof createBarberSchema>): Promise<{ id: string }> {
  await assertServicesExist(input.serviceIds);
  const passwordHash = await hashPassword(input.password);
  const slug = await uniqueSlug(input.name, async (s) => (await db.barber.count({ where: { slug: s } })) > 0);
  try {
    return await db.$transaction(async (tx) => {
      const user = await tx.user.create({
        data: { name: input.name, email: input.email, phone: input.phone, passwordHash, role: "BARBER" },
      });
      const barber = await tx.barber.create({
        data: {
          ...barberData(input),
          userId: user.id,
          slug,
          services: { create: input.serviceIds.map((serviceId) => ({ serviceId })) },
        },
      });
      await audit(tx, {
        actorId,
        action: "barber.create",
        entityType: "barber",
        entityId: barber.id,
        metadata: { name: input.name, email: input.email, services: input.serviceIds.length },
      });
      return { id: barber.id };
    });
  } catch (error) {
    if (isUniqueViolation(error)) throw new OperationError("An account with that email already exists.");
    throw error;
  }
}

export async function updateBarber(
  actorId: string,
  barberId: string,
  input: Out<typeof barberProfileSchema>,
): Promise<void> {
  const barber = await db.barber.findUnique({
    where: { id: barberId },
    select: { id: true, userId: true, services: { select: { serviceId: true } } },
  });
  if (!barber) throw new OperationError("Barber not found.");
  await assertServicesExist(input.serviceIds);

  const before = new Set(barber.services.map((s) => s.serviceId));
  const after = new Set(input.serviceIds);
  await db.$transaction(async (tx) => {
    await tx.user.update({ where: { id: barber.userId }, data: { name: input.name, phone: input.phone } });
    await tx.barber.update({ where: { id: barberId }, data: barberData(input) });
    await tx.barberService.deleteMany({ where: { barberId, serviceId: { notIn: input.serviceIds } } });
    await tx.barberService.createMany({
      data: input.serviceIds.filter((id) => !before.has(id)).map((serviceId) => ({ barberId, serviceId })),
      skipDuplicates: true,
    });
    await audit(tx, {
      actorId,
      action: "barber.update",
      entityType: "barber",
      entityId: barberId,
      metadata: {
        servicesAdded: [...after].filter((id) => !before.has(id)),
        servicesRemoved: [...before].filter((id) => !after.has(id)),
      },
    });
  });
}

/** BAR-002. Deactivated barbers disappear from booking; their existing appointments are kept. */
export async function setBarberActive(actorId: string, barberId: string, isActive: boolean): Promise<{ upcoming: number }> {
  const barber = await db.barber.findUnique({ where: { id: barberId }, select: { id: true } });
  if (!barber) throw new OperationError("Barber not found.");
  await db.$transaction(async (tx) => {
    await tx.barber.update({ where: { id: barberId }, data: { isActive } });
    await audit(tx, { actorId, action: isActive ? "barber.activate" : "barber.deactivate", entityType: "barber", entityId: barberId });
  });
  const upcoming = await db.appointment.count({
    where: { barberId, status: { in: ["PENDING", "CONFIRMED"] }, startAt: { gt: new Date() } },
  });
  return { upcoming };
}

export async function updateOwnBarberProfile(userId: string, input: Out<typeof barberSelfProfileSchema>): Promise<void> {
  const { count } = await db.barber.updateMany({
    where: { userId },
    data: { bio: input.bio, specialties: input.specialties, instagram: input.instagram },
  });
  if (count !== 1) throw new OperationError("Your account isn't linked to a barber profile.");
}

// ───────────────────────────── Schedules (BAR-004, TC-007) ─────────────────────────────

export async function saveWeeklySchedule(actorId: string, input: Out<typeof weeklyScheduleSchema>): Promise<void> {
  const exists = await db.barber.count({ where: { id: input.barberId } });
  if (!exists) throw new OperationError("Barber not found.");
  await db.$transaction(async (tx) => {
    for (const day of input.days) {
      const startMinute = hhmmToMinute(day.start);
      const endMinute = hhmmToMinute(day.end);
      await tx.barberSchedule.upsert({
        where: { barberId_dayOfWeek: { barberId: input.barberId, dayOfWeek: day.dayOfWeek } },
        create: { barberId: input.barberId, dayOfWeek: day.dayOfWeek, startMinute, endMinute, isActive: day.isActive },
        update: { startMinute, endMinute, isActive: day.isActive },
      });
    }
    await audit(tx, {
      actorId,
      action: "schedule.update",
      entityType: "barber",
      entityId: input.barberId,
      metadata: { days: input.days.map((d) => (d.isActive ? `${d.dayOfWeek}:${d.start}-${d.end}` : `${d.dayOfWeek}:off`)) },
    });
  });
}

export async function addBreak(actorId: string, input: Out<typeof breakSchema>): Promise<void> {
  await db.$transaction(async (tx) => {
    const created = await tx.barberBreak.create({
      data: {
        barberId: input.barberId,
        dayOfWeek: input.dayOfWeek,
        startMinute: hhmmToMinute(input.start),
        endMinute: hhmmToMinute(input.end),
        label: input.label,
      },
    });
    await audit(tx, { actorId, action: "schedule.break_add", entityType: "barber", entityId: input.barberId, metadata: { breakId: created.id, start: input.start, end: input.end, dayOfWeek: input.dayOfWeek } });
  });
}

export async function deleteBreak(actorId: string, breakId: string): Promise<void> {
  const row = await db.barberBreak.findUnique({ where: { id: breakId } });
  if (!row) throw new OperationError("Break not found.");
  await db.$transaction(async (tx) => {
    await tx.barberBreak.delete({ where: { id: breakId } });
    await audit(tx, { actorId, action: "schedule.break_remove", entityType: "barber", entityId: row.barberId, metadata: { breakId } });
  });
}

/** Time off blocks new bookings. Existing bookings in that window are reported so staff can move them. */
export async function addTimeOff(actorId: string, input: Out<typeof timeOffSchema>): Promise<{ conflicts: number }> {
  const startAt = shopDateTime(input.startDate, hhmmToMinute(input.startTime));
  const endAt = shopDateTime(input.endDate, hhmmToMinute(input.endTime));
  await db.$transaction(async (tx) => {
    const row = await tx.barberTimeOff.create({ data: { barberId: input.barberId, startAt, endAt, reason: input.reason } });
    await audit(tx, { actorId, action: "schedule.time_off_add", entityType: "barber", entityId: input.barberId, metadata: { timeOffId: row.id, startAt: startAt.toISOString(), endAt: endAt.toISOString() } });
  });
  const conflicts = await db.appointment.count({
    where: { barberId: input.barberId, status: { in: BLOCKING_STATUSES }, startAt: { lt: endAt }, endAt: { gt: startAt } },
  });
  return { conflicts };
}

export async function deleteTimeOff(actorId: string, timeOffId: string): Promise<void> {
  const row = await db.barberTimeOff.findUnique({ where: { id: timeOffId } });
  if (!row) throw new OperationError("Time off not found.");
  await db.$transaction(async (tx) => {
    await tx.barberTimeOff.delete({ where: { id: timeOffId } });
    await audit(tx, { actorId, action: "schedule.time_off_remove", entityType: "barber", entityId: row.barberId, metadata: { timeOffId } });
  });
}

// ───────────────────────────── Settings ─────────────────────────────

export async function updateBusinessSettings(actorId: string, input: Out<typeof businessSettingsSchema>): Promise<void> {
  await db.$transaction(async (tx) => {
    await tx.businessSettings.upsert({ where: { id: 1 }, create: { id: 1, ...input }, update: input });
    await audit(tx, { actorId, action: "settings.update", entityType: "business_settings", entityId: "1", metadata: input });
  });
}

export async function updateOperatingHours(actorId: string, input: Out<typeof operatingHoursSchema>): Promise<void> {
  await db.$transaction(async (tx) => {
    for (const d of input.days) {
      const data = { isClosed: d.isClosed, openMinute: hhmmToMinute(d.open), closeMinute: hhmmToMinute(d.close) };
      await tx.operatingHours.upsert({ where: { dayOfWeek: d.dayOfWeek }, create: { dayOfWeek: d.dayOfWeek, ...data }, update: data });
    }
    await audit(tx, {
      actorId,
      action: "settings.hours_update",
      entityType: "operating_hours",
      metadata: { days: input.days.map((d) => (d.isClosed ? `${d.dayOfWeek}:closed` : `${d.dayOfWeek}:${d.open}-${d.close}`)) },
    });
  });
}

// ───────────────────────────── People ─────────────────────────────

export async function addCustomerNote(authorId: string, customerId: string, body: string): Promise<void> {
  const customer = await db.user.findFirst({ where: { id: customerId, role: "CUSTOMER" }, select: { id: true } });
  if (!customer) throw new OperationError("Customer not found.");
  await db.customerNote.create({ data: { customerId, authorId, body } });
}

export async function deleteCustomerNote(actorId: string, noteId: string): Promise<void> {
  const note = await db.customerNote.findUnique({ where: { id: noteId } });
  if (!note) throw new OperationError("Note not found.");
  await db.$transaction(async (tx) => {
    await tx.customerNote.delete({ where: { id: noteId } });
    await audit(tx, { actorId, action: "customer_note.delete", entityType: "user", entityId: note.customerId });
  });
}

/** Super admin: role administration (PRD §3). Barber accounts are managed from the barber module. */
export async function setUserRole(actorId: string, userId: string, role: "SUPER_ADMIN" | "ADMIN" | "CUSTOMER"): Promise<void> {
  if (actorId === userId) throw new OperationError("You can't change your own role.");
  const user = await db.user.findUnique({ where: { id: userId }, select: { role: true } });
  if (!user) throw new OperationError("User not found.");
  if (user.role === "BARBER") throw new OperationError("Barber accounts are managed from Barbers.");
  if (user.role === role) return;
  await db.$transaction(async (tx) => {
    await tx.user.update({ where: { id: userId }, data: { role } });
    await audit(tx, { actorId, action: "user.role_change", entityType: "user", entityId: userId, metadata: { from: user.role, to: role } });
  });
  // Force a fresh sign-in so the new permissions apply everywhere at once.
  await destroyAllSessionsForUser(userId);
}

export async function setUserActive(actorId: string, userId: string, isActive: boolean): Promise<void> {
  if (actorId === userId) throw new OperationError("You can't deactivate your own account.");
  const user = await db.user.findUnique({ where: { id: userId }, select: { id: true } });
  if (!user) throw new OperationError("User not found.");
  await db.$transaction(async (tx) => {
    await tx.user.update({ where: { id: userId }, data: { isActive } });
    await audit(tx, { actorId, action: isActive ? "user.activate" : "user.deactivate", entityType: "user", entityId: userId });
  });
  if (!isActive) await destroyAllSessionsForUser(userId);
}

export async function createStaffUser(actorId: string, input: Out<typeof createStaffSchema>): Promise<void> {
  const passwordHash = await hashPassword(input.password);
  try {
    await db.$transaction(async (tx) => {
      const user = await tx.user.create({
        data: { name: input.name, email: input.email, phone: input.phone, passwordHash, role: input.role },
      });
      await audit(tx, { actorId, action: "user.create_staff", entityType: "user", entityId: user.id, metadata: { email: input.email, role: input.role } });
    });
  } catch (error) {
    if (isUniqueViolation(error)) throw new OperationError("An account with that email already exists.");
    throw error;
  }
}

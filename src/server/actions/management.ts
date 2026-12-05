"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { db } from "@/server/db";
import { assertRole } from "@/server/auth/guards";
import { rateLimit } from "@/server/rate-limit";
import { fail, ok, zodFieldErrors, type ActionResult } from "@/lib/action-result";
import { ADMIN_ROLES, STAFF_ROLES } from "@/lib/roles";
import { ANY_BARBER } from "@/lib/validation/booking";
import {
  barberProfileSchema,
  barberSelfProfileSchema,
  breakSchema,
  businessSettingsSchema,
  categorySchema,
  createBarberSchema,
  createStaffSchema,
  customerNoteSchema,
  operatingHoursSchema,
  recordPaymentSchema,
  refundSchema,
  serviceSchema,
  statusChangeSchema,
  timeOffSchema,
  userActiveSchema,
  userRoleSchema,
  uuidSchema,
  walkInSchema,
  weeklyScheduleSchema,
} from "@/lib/validation/admin";
import { serviceSlugsSchema, shopDateSchema, barberChoiceSchema } from "@/lib/validation/booking";
import { BookingError, createStaffBooking } from "@/server/services/booking";
import { OperationError, changeAppointmentStatus, recordPayment, refundPayment } from "@/server/services/operations";
import {
  addBreak,
  addCustomerNote,
  addTimeOff,
  createBarber,
  createCategory,
  createStaffUser,
  deleteBreak,
  deleteCustomerNote,
  deleteTimeOff,
  saveService,
  saveWeeklySchedule,
  setBarberActive,
  setUserActive,
  setUserRole,
  updateBarber,
  updateBusinessSettings,
  updateOperatingHours,
  updateOwnBarberProfile,
} from "@/server/services/management";
import { getAvailability, getBookingSettings, getEligibleBarbers, resolveServices } from "@/server/services/availability";
import type { AppRole } from "@/lib/roles";

/**
 * Management Server Actions. Each one: checks the role on the server,
 * validates input with the shared schema, delegates to a service, and maps
 * domain errors to messages. Public pages are revalidated after catalog,
 * barber and settings changes so the website reflects them.
 */

const SESSION_ENDED = "Your session has ended or you don't have access. Please sign in again.";

async function actor(roles: readonly AppRole[]) {
  return assertRole(roles).catch(() => null);
}

function failure(error: unknown): ActionResult<never> {
  if (error instanceof OperationError || error instanceof BookingError) return fail(error.message);
  console.error("[management]", error);
  return fail("Something went wrong. Please try again.");
}

const invalid = (error: z.ZodError) => fail("Check the highlighted fields.", zodFieldErrors(error));

/** Website pages are ISR-cached; refresh them when what they show changes. */
function refreshPublic() {
  revalidatePath("/", "layout");
}

// ───────────────────────────── Appointments ─────────────────────────────

export async function changeAppointmentStatusAction(input: unknown): Promise<ActionResult> {
  const user = await actor(STAFF_ROLES);
  if (!user) return fail(SESSION_ENDED);
  const parsed = statusChangeSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error);
  try {
    await changeAppointmentStatus({
      actor: { id: user.id, role: user.role },
      reference: parsed.data.reference,
      to: parsed.data.to,
      cancelReason: parsed.data.cancelReason ?? undefined,
    });
  } catch (error) {
    return failure(error);
  }
  revalidatePath("/admin", "layout");
  revalidatePath("/barber", "layout");
  return ok(undefined, "Status updated.");
}

const slotQuerySchema = z.object({ services: serviceSlugsSchema, barber: barberChoiceSchema, date: shopDateSchema });

/** Free start times for a staff booking (no minimum notice). */
export async function staffSlotsAction(input: unknown): Promise<ActionResult<{ times: string[] }>> {
  const user = await actor(ADMIN_ROLES);
  if (!user) return fail(SESSION_ENDED);
  const parsed = slotQuerySchema.safeParse(input);
  if (!parsed.success) return fail("Choose services, a barber and a date.");
  const resolved = await resolveServices(parsed.data.services);
  if (!resolved) return fail("One of the selected services is inactive.");
  const eligible = await getEligibleBarbers(resolved.services.map((s) => s.id));
  const candidates = parsed.data.barber === ANY_BARBER ? eligible : eligible.filter((b) => b.slug === parsed.data.barber);
  if (candidates.length === 0) return ok({ times: [] }, "This barber doesn't offer all of the selected services.");
  const settings = { ...(await getBookingSettings()), minNoticeMinutes: 0 };
  const availability = await getAvailability({
    barberIds: candidates.map((b) => b.id),
    durationMinutes: resolved.totalDuration,
    dates: [parsed.data.date],
    settings,
  });
  return ok({ times: (availability.get(parsed.data.date) ?? []).map((s) => s.time) });
}

export async function createWalkInAction(input: unknown): Promise<ActionResult> {
  const user = await actor(ADMIN_ROLES);
  if (!user) return fail(SESSION_ENDED);
  const parsed = walkInSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error);
  const v = parsed.data;

  let customerId: string | null = null;
  if (v.customerMode === "account") {
    const customer = await db.user.findFirst({
      where: { email: v.customerEmail, role: "CUSTOMER", isActive: true },
      select: { id: true },
    });
    if (!customer) return fail("No active customer account with that email.", { customerEmail: "No customer with this email" });
    customerId = customer.id;
  }

  let reference: string;
  try {
    ({ reference } = await createStaffBooking({
      actorId: user.id,
      source: v.source,
      customerId,
      guest: customerId ? null : { name: v.guestName ?? "", phone: v.guestPhone ? v.guestPhone.replace(/^(\+62|62|0)/, "+62") : null },
      services: v.services,
      barber: v.barber,
      date: v.date,
      time: v.time,
      notes: v.notes || undefined,
    }));
  } catch (error) {
    return failure(error);
  }
  revalidatePath("/admin", "layout");
  redirect(`/admin/appointments/${reference}?created=1`);
}

// ───────────────────────────── Payments ─────────────────────────────

export async function recordPaymentAction(input: unknown): Promise<ActionResult<{ receiptNumber: string }>> {
  const user = await actor(ADMIN_ROLES);
  if (!user) return fail(SESSION_ENDED);
  const parsed = recordPaymentSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error);
  const limit = rateLimit(`payment:${user.id}`, 60, 10 * 60 * 1000);
  if (!limit.allowed) return fail("Too many requests. Please wait a moment.");
  try {
    const result = await recordPayment({
      actorId: user.id,
      reference: parsed.data.reference,
      method: parsed.data.method,
      discount: parsed.data.discount,
      paymentRef: parsed.data.paymentRef ?? undefined,
      notes: parsed.data.notes ?? undefined,
    });
    revalidatePath("/admin", "layout");
    return ok(result, `Payment recorded · ${result.receiptNumber}`);
  } catch (error) {
    return failure(error);
  }
}

export async function refundPaymentAction(input: unknown): Promise<ActionResult> {
  const user = await actor(ADMIN_ROLES);
  if (!user) return fail(SESSION_ENDED);
  const parsed = refundSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error);
  try {
    await refundPayment({ actorId: user.id, ...parsed.data });
  } catch (error) {
    return failure(error);
  }
  revalidatePath("/admin", "layout");
  return ok(undefined, "Refund recorded.");
}

// ───────────────────────────── Catalog ─────────────────────────────

export async function saveServiceAction(input: unknown): Promise<ActionResult> {
  const user = await actor(ADMIN_ROLES);
  if (!user) return fail(SESSION_ENDED);
  const parsed = serviceSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error);
  try {
    await saveService(user.id, parsed.data);
  } catch (error) {
    return failure(error);
  }
  refreshPublic();
  return ok(undefined, parsed.data.id ? "Service updated." : "Service created.");
}

export async function createCategoryAction(input: unknown): Promise<ActionResult> {
  const user = await actor(ADMIN_ROLES);
  if (!user) return fail(SESSION_ENDED);
  const parsed = categorySchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error);
  try {
    await createCategory(user.id, parsed.data.name);
  } catch (error) {
    return failure(error);
  }
  refreshPublic();
  return ok(undefined, "Category created.");
}

// ───────────────────────────── Barbers ─────────────────────────────

export async function createBarberAction(input: unknown): Promise<ActionResult> {
  const user = await actor(ADMIN_ROLES);
  if (!user) return fail(SESSION_ENDED);
  const parsed = createBarberSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error);
  let id: string;
  try {
    ({ id } = await createBarber(user.id, parsed.data));
  } catch (error) {
    return failure(error);
  }
  refreshPublic();
  redirect(`/admin/barbers/${id}?created=1`);
}

export async function updateBarberAction(barberId: string, input: unknown): Promise<ActionResult> {
  const user = await actor(ADMIN_ROLES);
  if (!user) return fail(SESSION_ENDED);
  const id = uuidSchema.safeParse(barberId);
  const parsed = barberProfileSchema.safeParse(input);
  if (!id.success) return fail("Barber not found.");
  if (!parsed.success) return invalid(parsed.error);
  try {
    await updateBarber(user.id, id.data, parsed.data);
  } catch (error) {
    return failure(error);
  }
  refreshPublic();
  return ok(undefined, "Barber profile saved.");
}

export async function setBarberActiveAction(input: unknown): Promise<ActionResult> {
  const user = await actor(ADMIN_ROLES);
  if (!user) return fail(SESSION_ENDED);
  const parsed = z.object({ barberId: uuidSchema, isActive: z.boolean() }).safeParse(input);
  if (!parsed.success) return fail("Invalid request.");
  try {
    const { upcoming } = await setBarberActive(user.id, parsed.data.barberId, parsed.data.isActive);
    refreshPublic();
    return ok(
      undefined,
      parsed.data.isActive
        ? "Barber is bookable again."
        : upcoming > 0
          ? `Barber deactivated. ${upcoming} upcoming booking(s) are kept — reassign or cancel them from Appointments.`
          : "Barber deactivated.",
    );
  } catch (error) {
    return failure(error);
  }
}

export async function saveScheduleAction(input: unknown): Promise<ActionResult> {
  const user = await actor(ADMIN_ROLES);
  if (!user) return fail(SESSION_ENDED);
  const parsed = weeklyScheduleSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error);
  try {
    await saveWeeklySchedule(user.id, parsed.data);
  } catch (error) {
    return failure(error);
  }
  refreshPublic();
  return ok(undefined, "Weekly schedule saved. Availability now follows the new hours.");
}

export async function addBreakAction(input: unknown): Promise<ActionResult> {
  const user = await actor(ADMIN_ROLES);
  if (!user) return fail(SESSION_ENDED);
  const parsed = breakSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error);
  try {
    await addBreak(user.id, parsed.data);
  } catch (error) {
    return failure(error);
  }
  revalidatePath("/admin", "layout");
  return ok(undefined, "Break added.");
}

export async function deleteBreakAction(breakId: string): Promise<ActionResult> {
  const user = await actor(ADMIN_ROLES);
  if (!user) return fail(SESSION_ENDED);
  const id = uuidSchema.safeParse(breakId);
  if (!id.success) return fail("Break not found.");
  try {
    await deleteBreak(user.id, id.data);
  } catch (error) {
    return failure(error);
  }
  revalidatePath("/admin", "layout");
  return ok(undefined, "Break removed.");
}

export async function addTimeOffAction(input: unknown): Promise<ActionResult> {
  const user = await actor(ADMIN_ROLES);
  if (!user) return fail(SESSION_ENDED);
  const parsed = timeOffSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error);
  try {
    const { conflicts } = await addTimeOff(user.id, parsed.data);
    revalidatePath("/admin", "layout");
    return ok(
      undefined,
      conflicts > 0
        ? `Time off added. ${conflicts} existing booking(s) fall in this period — review them in Appointments.`
        : "Time off added.",
    );
  } catch (error) {
    return failure(error);
  }
}

export async function deleteTimeOffAction(timeOffId: string): Promise<ActionResult> {
  const user = await actor(ADMIN_ROLES);
  if (!user) return fail(SESSION_ENDED);
  const id = uuidSchema.safeParse(timeOffId);
  if (!id.success) return fail("Time off not found.");
  try {
    await deleteTimeOff(user.id, id.data);
  } catch (error) {
    return failure(error);
  }
  revalidatePath("/admin", "layout");
  return ok(undefined, "Time off removed.");
}

// ───────────────────────────── Settings ─────────────────────────────

export async function updateSettingsAction(input: unknown): Promise<ActionResult> {
  const user = await actor(ADMIN_ROLES);
  if (!user) return fail(SESSION_ENDED);
  const parsed = businessSettingsSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error);
  try {
    await updateBusinessSettings(user.id, parsed.data);
  } catch (error) {
    return failure(error);
  }
  refreshPublic();
  return ok(undefined, "Settings saved.");
}

export async function updateHoursAction(input: unknown): Promise<ActionResult> {
  const user = await actor(ADMIN_ROLES);
  if (!user) return fail(SESSION_ENDED);
  const parsed = operatingHoursSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error);
  try {
    await updateOperatingHours(user.id, parsed.data);
  } catch (error) {
    return failure(error);
  }
  refreshPublic();
  return ok(undefined, "Opening hours saved.");
}

// ───────────────────────────── Customers ─────────────────────────────

/** Admins may note any customer; barbers only customers they have served or are booked with. */
export async function addCustomerNoteAction(input: unknown): Promise<ActionResult> {
  const user = await actor(STAFF_ROLES);
  if (!user) return fail(SESSION_ENDED);
  const parsed = customerNoteSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error);
  if (user.role === "BARBER") {
    const served = await db.appointment.count({
      where: { customerId: parsed.data.customerId, barber: { userId: user.id } },
    });
    if (served === 0) return fail("You can only add notes for your own customers.");
  }
  try {
    await addCustomerNote(user.id, parsed.data.customerId, parsed.data.body);
  } catch (error) {
    return failure(error);
  }
  revalidatePath("/admin", "layout");
  revalidatePath("/barber", "layout");
  return ok(undefined, "Note saved.");
}

export async function deleteCustomerNoteAction(noteId: string): Promise<ActionResult> {
  const user = await actor(ADMIN_ROLES);
  if (!user) return fail(SESSION_ENDED);
  const id = uuidSchema.safeParse(noteId);
  if (!id.success) return fail("Note not found.");
  try {
    await deleteCustomerNote(user.id, id.data);
  } catch (error) {
    return failure(error);
  }
  revalidatePath("/admin", "layout");
  return ok(undefined, "Note deleted.");
}

// ───────────────────────────── Users (super admin) ─────────────────────────────

export async function setUserRoleAction(input: unknown): Promise<ActionResult> {
  const user = await actor(["SUPER_ADMIN"]);
  if (!user) return fail(SESSION_ENDED);
  const parsed = userRoleSchema.safeParse(input);
  if (!parsed.success) return fail("Invalid request.");
  try {
    await setUserRole(user.id, parsed.data.userId, parsed.data.role);
  } catch (error) {
    return failure(error);
  }
  revalidatePath("/admin/users");
  return ok(undefined, "Role updated. The user must sign in again.");
}

export async function setUserActiveAction(input: unknown): Promise<ActionResult> {
  const user = await actor(["SUPER_ADMIN"]);
  if (!user) return fail(SESSION_ENDED);
  const parsed = userActiveSchema.safeParse(input);
  if (!parsed.success) return fail("Invalid request.");
  try {
    await setUserActive(user.id, parsed.data.userId, parsed.data.isActive);
  } catch (error) {
    return failure(error);
  }
  revalidatePath("/admin/users");
  refreshPublic();
  return ok(undefined, parsed.data.isActive ? "Account activated." : "Account deactivated and signed out.");
}

export async function createStaffAction(input: unknown): Promise<ActionResult> {
  const user = await actor(["SUPER_ADMIN"]);
  if (!user) return fail(SESSION_ENDED);
  const parsed = createStaffSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error);
  try {
    await createStaffUser(user.id, parsed.data);
  } catch (error) {
    return failure(error);
  }
  revalidatePath("/admin/users");
  return ok(undefined, "Staff account created.");
}

// ───────────────────────────── Barber self-service ─────────────────────────────

export async function updateOwnBarberProfileAction(input: unknown): Promise<ActionResult> {
  const user = await actor(["BARBER"]);
  if (!user) return fail(SESSION_ENDED);
  const parsed = barberSelfProfileSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error);
  try {
    await updateOwnBarberProfile(user.id, parsed.data);
  } catch (error) {
    return failure(error);
  }
  refreshPublic();
  return ok(undefined, "Profile updated.");
}

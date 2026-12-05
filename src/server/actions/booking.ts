"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { assertRole } from "@/server/auth/guards";
import { rateLimit } from "@/server/rate-limit";
import { BookingError, cancelBooking, createBooking, rescheduleBooking } from "@/server/services/booking";
import { fail, ok, zodFieldErrors, type ActionResult } from "@/lib/action-result";
import {
  cancelBookingSchema,
  createBookingSchema,
  rescheduleBookingSchema,
} from "@/lib/validation/booking";

/**
 * Customer booking actions. Thin wrappers: authenticate, validate, rate-limit,
 * then delegate to the booking service, which owns every business rule.
 */

async function currentCustomer() {
  return assertRole(["CUSTOMER"]).catch(() => null);
}

function bookingFailure(error: unknown): ActionResult<never> {
  if (error instanceof BookingError) return fail(error.message);
  console.error("[booking]", error);
  return fail("We couldn't complete that right now. Please try again.");
}

/** BK-007: create a booking; on success go to the confirmation screen. */
export async function createBookingAction(input: unknown): Promise<ActionResult> {
  const customer = await currentCustomer();
  if (!customer) return fail("Please sign in with a customer account to book.");

  const parsed = createBookingSchema.safeParse(input);
  if (!parsed.success) return fail("Some booking details are missing or invalid.", zodFieldErrors(parsed.error));

  const limit = rateLimit(`booking:create:${customer.id}`, 10, 10 * 60 * 1000);
  if (!limit.allowed) return fail("Too many booking attempts. Please wait a few minutes.");

  let reference: string;
  try {
    ({ reference } = await createBooking({ customerId: customer.id, ...parsed.data }));
  } catch (error) {
    return bookingFailure(error);
  }
  revalidatePath("/account/appointments");
  redirect(`/booking/confirmation?ref=${reference}`);
}

/** BK-009: cancel an own booking within the cancellation policy. */
export async function cancelBookingAction(input: unknown): Promise<ActionResult> {
  const customer = await currentCustomer();
  if (!customer) return fail("Your session has ended. Please sign in again.");

  const parsed = cancelBookingSchema.safeParse(input);
  if (!parsed.success) return fail("Check the highlighted fields.", zodFieldErrors(parsed.error));

  try {
    await cancelBooking({ customerId: customer.id, ...parsed.data });
  } catch (error) {
    return bookingFailure(error);
  }
  revalidatePath(`/account/appointments/${parsed.data.reference}`);
  revalidatePath("/account/appointments");
  return ok(undefined, "Your booking has been cancelled.");
}

/** BK-010: move an own booking to another available slot with the same barber. */
export async function rescheduleBookingAction(input: unknown): Promise<ActionResult> {
  const customer = await currentCustomer();
  if (!customer) return fail("Your session has ended. Please sign in again.");

  const parsed = rescheduleBookingSchema.safeParse(input);
  if (!parsed.success) return fail("Some details are missing or invalid.", zodFieldErrors(parsed.error));

  const limit = rateLimit(`booking:reschedule:${customer.id}`, 10, 10 * 60 * 1000);
  if (!limit.allowed) return fail("Too many attempts. Please wait a few minutes.");

  try {
    await rescheduleBooking({ customerId: customer.id, ...parsed.data });
  } catch (error) {
    return bookingFailure(error);
  }
  revalidatePath("/account/appointments");
  redirect(`/account/appointments/${parsed.data.reference}?rescheduled=1`);
}

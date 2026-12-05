import "server-only";
import { db } from "@/server/db";
import { audit } from "@/server/audit";
import { isUniqueViolation } from "@/server/db-errors";
import { generateReceiptNumber } from "@/lib/reference";
import { formatDuration, formatInShopTz, formatRupiah } from "@/lib/format";
import { toShopDate } from "@/lib/time";
import type { AppRole } from "@/lib/roles";
import type { AppointmentStatus, PaymentMethod } from "@/generated/prisma/enums";
import type { Prisma } from "@/generated/prisma/client";
import { canTransition, TransitionError, transitionAppointment } from "./appointment-status";
import { getBookingSettings } from "./availability";
import { notify } from "./notifications";

/**
 * Front-desk operations: appointment status changes by staff (PRD §4.6, BAR-006)
 * and payment recording (PRD §4.9, TC-009). Every rule lives here; the
 * dashboards and Server Actions only call these functions.
 */

export class OperationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "OperationError";
  }
}

export type Actor = { id: string; role: AppRole };

const isAdmin = (actor: Actor) => actor.role === "ADMIN" || actor.role === "SUPER_ADMIN";

/** Statuses a barber may set on their own appointments. Confirming and cancelling are admin decisions. */
const BARBER_TARGETS: readonly AppointmentStatus[] = ["CHECKED_IN", "IN_PROGRESS", "COMPLETED", "NO_SHOW"];

const STATUS_VERB: Partial<Record<AppointmentStatus, string>> = {
  CONFIRMED: "confirmed",
  CHECKED_IN: "checked in",
  IN_PROGRESS: "started",
  COMPLETED: "completed",
  CANCELLED: "cancelled",
  NO_SHOW: "marked as no-show",
};

type Tx = Prisma.TransactionClient;

/** Next statuses this actor may choose for an appointment (drives the action buttons). */
export function allowedNextStatuses(
  actor: Actor,
  appointment: { status: AppointmentStatus; startAt: Date },
  noShowGraceMinutes: number,
  now = new Date(),
): AppointmentStatus[] {
  const candidates: AppointmentStatus[] = (
    ["CONFIRMED", "CHECKED_IN", "IN_PROGRESS", "COMPLETED", "CANCELLED", "NO_SHOW"] as const
  ).filter((to) => canTransition(appointment.status, to));
  return candidates.filter((to) => {
    if (!isAdmin(actor) && !BARBER_TARGETS.includes(to)) return false;
    if (to === "NO_SHOW") return now.getTime() >= appointment.startAt.getTime() + noShowGraceMinutes * 60_000;
    // Arrival can only be recorded on the day of the appointment.
    if (to === "CHECKED_IN") return toShopDate(appointment.startAt) === toShopDate(now);
    return true;
  });
}

async function createReceipt(tx: Tx, appointmentId: string, subtotal: number, now: Date) {
  const datePart = formatInShopTz(now, "yyyyMMdd");
  for (let attempt = 1; ; attempt++) {
    try {
      return await tx.transaction.create({
        data: { appointmentId, receiptNumber: generateReceiptNumber(datePart), subtotal, total: subtotal, status: "UNPAID" },
      });
    } catch (error) {
      if (isUniqueViolation(error, "receipt_number") && attempt < 4) continue;
      throw error;
    }
  }
}

export type StatusChangeInput = {
  actor: Actor;
  reference: string;
  to: AppointmentStatus;
  note?: string;
  cancelReason?: string;
};

export async function changeAppointmentStatus(input: StatusChangeInput, now = new Date()): Promise<void> {
  const { actor } = input;
  const appointment = await db.appointment.findUnique({
    where: { reference: input.reference },
    select: {
      id: true,
      reference: true,
      status: true,
      startAt: true,
      totalPrice: true,
      customerId: true,
      barber: { select: { userId: true } },
      transaction: { select: { id: true, status: true } },
    },
  });
  // Barbers only see their own appointments: anything else is "not found" (PRD §3.1).
  if (!appointment || (!isAdmin(actor) && appointment.barber.userId !== actor.id)) {
    throw new OperationError("Appointment not found.");
  }

  const settings = await getBookingSettings();
  const allowed = allowedNextStatuses(actor, appointment, settings.noShowGraceMinutes, now);
  if (!allowed.includes(input.to)) {
    if (input.to === "NO_SHOW" && canTransition(appointment.status, "NO_SHOW")) {
      throw new OperationError(
        `No-show can be recorded ${formatDuration(settings.noShowGraceMinutes)} after the start time.`,
      );
    }
    throw new OperationError("That status change isn't allowed for this appointment.");
  }
  if (input.to === "CANCELLED" && !input.cancelReason) {
    throw new OperationError("Give a reason for cancelling.");
  }

  try {
    await db.$transaction(async (tx) => {
      await transitionAppointment(tx, {
        appointmentId: appointment.id,
        from: appointment.status,
        to: input.to,
        actorId: actor.id,
        note: input.note,
        cancelReason: input.cancelReason,
        at: now,
      });

      // A service in progress gets an open bill; a cancelled/no-show booking's open bill is voided.
      if ((input.to === "IN_PROGRESS" || input.to === "COMPLETED") && !appointment.transaction) {
        await createReceipt(tx, appointment.id, appointment.totalPrice, now);
      }
      if ((input.to === "CANCELLED" || input.to === "NO_SHOW") && appointment.transaction?.status === "UNPAID") {
        await tx.transaction.update({ where: { id: appointment.transaction.id }, data: { status: "VOID" } });
      }

      if (input.to === "CANCELLED" || input.to === "NO_SHOW") {
        await audit(tx, {
          actorId: actor.id,
          action: input.to === "CANCELLED" ? "appointment.cancel" : "appointment.no_show",
          entityType: "appointment",
          entityId: appointment.id,
          metadata: { reference: appointment.reference, from: appointment.status, reason: input.cancelReason ?? null },
        });
      }

      const verb = STATUS_VERB[input.to];
      if (appointment.customerId && verb) {
        await notify(tx, [
          {
            userId: appointment.customerId,
            type: input.to === "CANCELLED" ? "BOOKING_CANCELLED" : "BOOKING_STATUS_CHANGED",
            title: `Booking ${verb}`,
            body:
              input.to === "CANCELLED"
                ? `${appointment.reference} was cancelled by the shop${input.cancelReason ? `: ${input.cancelReason}` : "."}`
                : `${appointment.reference} · ${formatInShopTz(appointment.startAt, "EEE d MMM, HH:mm")} WIB was ${verb}.`,
            link: `/account/appointments/${appointment.reference}`,
          },
        ]);
      }
    });
  } catch (error) {
    if (error instanceof TransitionError) throw new OperationError(error.message);
    throw error;
  }
}

// ───────────────────────────── Payments ─────────────────────────────

export type RecordPaymentInput = {
  actorId: string;
  reference: string;
  method: PaymentMethod;
  discount: number;
  paymentRef?: string;
  notes?: string;
};

/**
 * TC-009: staff verify and record a payment. Choosing a method is not payment
 * by itself (PRD §4.9): this is only called after staff have received it.
 */
export async function recordPayment(input: RecordPaymentInput, now = new Date()): Promise<{ receiptNumber: string }> {
  const appointment = await db.appointment.findUnique({
    where: { reference: input.reference },
    select: {
      id: true,
      reference: true,
      status: true,
      totalPrice: true,
      customerId: true,
      transaction: { select: { id: true, status: true } },
    },
  });
  if (!appointment) throw new OperationError("Appointment not found.");
  if (appointment.status === "CANCELLED" || appointment.status === "NO_SHOW") {
    throw new OperationError("Payments can't be recorded for cancelled or no-show appointments.");
  }
  if (appointment.transaction?.status === "PAID" || appointment.transaction?.status === "REFUNDED") {
    throw new OperationError("This appointment has already been paid.");
  }
  if (input.discount < 0 || input.discount > appointment.totalPrice) {
    throw new OperationError("Discount must be between 0 and the bill total.");
  }
  if (input.method === "QRIS" && !input.paymentRef) {
    throw new OperationError("Enter the QRIS transaction reference shown on the payment confirmation.");
  }

  const total = appointment.totalPrice - input.discount;
  return db.$transaction(async (tx) => {
    const existing = appointment.transaction ?? (await createReceipt(tx, appointment.id, appointment.totalPrice, now));
    // Conditional on still being unpaid/void, so two staff can't record the same bill twice.
    const { count } = await tx.transaction.updateMany({
      where: { id: existing.id, status: { in: ["UNPAID", "VOID"] } },
      data: {
        subtotal: appointment.totalPrice,
        discount: input.discount,
        total,
        method: input.method,
        status: "PAID",
        paymentRef: input.paymentRef ?? null,
        notes: input.notes ?? null,
        paidAt: now,
        recordedById: input.actorId,
      },
    });
    if (count !== 1) throw new OperationError("This bill was just updated by someone else. Refresh and try again.");
    const saved = await tx.transaction.findUniqueOrThrow({ where: { id: existing.id }, select: { receiptNumber: true } });

    await audit(tx, {
      actorId: input.actorId,
      action: "transaction.record_payment",
      entityType: "transaction",
      entityId: existing.id,
      metadata: { reference: appointment.reference, method: input.method, subtotal: appointment.totalPrice, discount: input.discount, total },
    });
    if (appointment.customerId) {
      await notify(tx, [
        {
          userId: appointment.customerId,
          type: "PAYMENT_RECORDED",
          title: "Payment received",
          body: `${formatRupiah(total)} for ${appointment.reference} · receipt ${saved.receiptNumber}. Thank you!`,
          link: `/account/appointments/${appointment.reference}`,
        },
      ]);
    }
    return { receiptNumber: saved.receiptNumber };
  });
}

/** Full or partial refund of a paid bill, with reason (audit trail, PRD §4.9). */
export async function refundPayment(
  input: { actorId: string; transactionId: string; amount: number; reason: string },
  now = new Date(),
): Promise<void> {
  const trx = await db.transaction.findUnique({
    where: { id: input.transactionId },
    select: { id: true, status: true, total: true, refundedAmount: true, receiptNumber: true },
  });
  if (!trx) throw new OperationError("Transaction not found.");
  if (trx.status !== "PAID") throw new OperationError("Only paid transactions can be refunded.");
  const refundable = trx.total - trx.refundedAmount;
  if (input.amount <= 0 || input.amount > refundable) {
    throw new OperationError(`Refund must be between Rp 1 and ${formatRupiah(refundable)}.`);
  }

  const refunded = trx.refundedAmount + input.amount;
  await db.$transaction(async (tx) => {
    const { count } = await tx.transaction.updateMany({
      where: { id: trx.id, status: "PAID", refundedAmount: trx.refundedAmount },
      data: {
        refundedAmount: refunded,
        refundedAt: now,
        refundReason: input.reason,
        status: refunded === trx.total ? "REFUNDED" : "PAID",
      },
    });
    if (count !== 1) throw new OperationError("This transaction was just updated. Refresh and try again.");
    await audit(tx, {
      actorId: input.actorId,
      action: "transaction.refund",
      entityType: "transaction",
      entityId: trx.id,
      metadata: { receiptNumber: trx.receiptNumber, amount: input.amount, totalRefunded: refunded, reason: input.reason },
    });
  });
}

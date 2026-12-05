import "server-only";
import type { AppointmentStatus } from "@/generated/prisma/enums";
import type { Prisma } from "@/generated/prisma/client";

/**
 * Appointment lifecycle (PRD §4.6). Every status change goes through
 * `transitionAppointment`, which enforces the allowed transitions, stamps the
 * matching timestamp and writes a status-history row in the same transaction.
 */

export const STATUS_TRANSITIONS: Record<AppointmentStatus, readonly AppointmentStatus[]> = {
  PENDING: ["CONFIRMED", "CANCELLED"],
  CONFIRMED: ["CHECKED_IN", "CANCELLED", "NO_SHOW"],
  CHECKED_IN: ["IN_PROGRESS", "CANCELLED"],
  IN_PROGRESS: ["COMPLETED"],
  COMPLETED: [],
  CANCELLED: [],
  NO_SHOW: [],
};

/** Statuses a customer may still change (cancel / reschedule) themselves. */
export const CUSTOMER_EDITABLE_STATUSES: readonly AppointmentStatus[] = ["PENDING", "CONFIRMED"];

export function canTransition(from: AppointmentStatus, to: AppointmentStatus): boolean {
  return STATUS_TRANSITIONS[from].includes(to);
}

export class TransitionError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "TransitionError";
  }
}

type Tx = Prisma.TransactionClient;

export type TransitionInput = {
  appointmentId: string;
  from: AppointmentStatus;
  to: AppointmentStatus;
  actorId: string | null;
  note?: string;
  cancelReason?: string;
  at?: Date;
};

/**
 * Move an appointment from `from` to `to`. The update is conditional on the
 * row still being in `from`, so two concurrent changes cannot both win; the
 * loser gets a TransitionError.
 */
export async function transitionAppointment(tx: Tx, input: TransitionInput): Promise<void> {
  const { appointmentId, from, to, actorId } = input;
  if (!canTransition(from, to)) {
    throw new TransitionError(`An appointment that is ${from.toLowerCase()} cannot become ${to.toLowerCase()}.`);
  }
  const at = input.at ?? new Date();

  const stamp: Prisma.AppointmentUncheckedUpdateManyInput = { status: to };
  if (to === "CHECKED_IN") stamp.checkedInAt = at;
  if (to === "IN_PROGRESS") stamp.startedAt = at;
  if (to === "COMPLETED") stamp.completedAt = at;
  if (to === "CANCELLED") {
    stamp.cancelledAt = at;
    stamp.cancelReason = input.cancelReason ?? null;
    stamp.cancelledById = actorId;
  }

  const { count } = await tx.appointment.updateMany({ where: { id: appointmentId, status: from }, data: stamp });
  if (count !== 1) throw new TransitionError("This appointment was just updated by someone else. Refresh and try again.");

  await tx.appointmentStatusHistory.create({
    data: { appointmentId, fromStatus: from, toStatus: to, changedById: actorId, note: input.note ?? null, createdAt: at },
  });
}

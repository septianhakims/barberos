import type { AppointmentStatus, PaymentStatus } from "@/generated/prisma/enums";
import { cn } from "@/lib/utils";

export const APPOINTMENT_STATUS_LABEL: Record<AppointmentStatus, string> = {
  PENDING: "Pending",
  CONFIRMED: "Confirmed",
  CHECKED_IN: "Checked in",
  IN_PROGRESS: "In progress",
  COMPLETED: "Completed",
  CANCELLED: "Cancelled",
  NO_SHOW: "No show",
};

const APPOINTMENT_TONE: Record<AppointmentStatus, string> = {
  PENDING: "border-warning/40 bg-warning/10 text-warning",
  CONFIRMED: "border-primary/40 bg-primary/10 text-primary",
  CHECKED_IN: "border-chart-4/50 bg-chart-4/10 text-chart-4",
  IN_PROGRESS: "border-chart-2/50 bg-chart-2/10 text-chart-2",
  COMPLETED: "border-success/40 bg-success/10 text-success",
  CANCELLED: "border-border bg-muted text-muted-foreground",
  NO_SHOW: "border-destructive/40 bg-destructive/10 text-destructive",
};

export function AppointmentStatusBadge({ status, className }: { status: AppointmentStatus; className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 border px-2 py-0.5 text-[0.7rem] font-medium tracking-wide uppercase",
        APPOINTMENT_TONE[status],
        className,
      )}
    >
      <span aria-hidden className="size-1.5 rounded-full bg-current" />
      {APPOINTMENT_STATUS_LABEL[status]}
    </span>
  );
}

export const PAYMENT_STATUS_LABEL: Record<PaymentStatus, string> = {
  UNPAID: "Unpaid",
  PAID: "Paid",
  REFUNDED: "Refunded",
  VOID: "Void",
};

const PAYMENT_TONE: Record<PaymentStatus, string> = {
  UNPAID: "border-warning/40 bg-warning/10 text-warning",
  PAID: "border-success/40 bg-success/10 text-success",
  REFUNDED: "border-chart-4/50 bg-chart-4/10 text-chart-4",
  VOID: "border-border bg-muted text-muted-foreground",
};

export function PaymentStatusBadge({ status, className }: { status: PaymentStatus; className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex items-center border px-2 py-0.5 text-[0.7rem] font-medium tracking-wide uppercase",
        PAYMENT_TONE[status],
        className,
      )}
    >
      {PAYMENT_STATUS_LABEL[status]}
    </span>
  );
}

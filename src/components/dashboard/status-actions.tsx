"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { CalendarCheck, CheckCheck, CircleSlash, DoorOpen, Play, XCircle } from "lucide-react";
import { toast } from "sonner";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Spinner } from "@/components/ui/spinner";
import { Textarea } from "@/components/ui/textarea";
import { FormAlert } from "@/components/forms/form-fields";
import { changeAppointmentStatusAction } from "@/server/actions/management";
import type { AppointmentStatus } from "@/generated/prisma/enums";

const ACTIONS: Record<
  Exclude<AppointmentStatus, "PENDING">,
  { label: string; icon: typeof Play; variant: "default" | "outline" | "destructive"; confirm?: string }
> = {
  CONFIRMED: { label: "Confirm", icon: CalendarCheck, variant: "default" },
  CHECKED_IN: { label: "Check in", icon: DoorOpen, variant: "default" },
  IN_PROGRESS: { label: "Start service", icon: Play, variant: "default" },
  COMPLETED: { label: "Complete", icon: CheckCheck, variant: "default" },
  NO_SHOW: {
    label: "Mark no-show",
    icon: CircleSlash,
    variant: "outline",
    confirm: "The customer didn't arrive. The booking is closed and its time released.",
  },
  CANCELLED: {
    label: "Cancel",
    icon: XCircle,
    variant: "outline",
    confirm: "The booking is cancelled, its time released, and the customer notified.",
  },
};

/**
 * Buttons for the status changes the server says this user may make right now
 * (PRD §4.6, BAR-006). The server re-checks everything on submit.
 */
export function StatusActions({ reference, allowed, size = "default" }: { reference: string; allowed: AppointmentStatus[]; size?: "default" | "sm" }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [confirming, setConfirming] = useState<AppointmentStatus | null>(null);
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);

  const run = (to: AppointmentStatus) => {
    setError(null);
    startTransition(async () => {
      const result = await changeAppointmentStatusAction({ reference, to, cancelReason: to === "CANCELLED" ? reason : undefined });
      if (!result.ok) {
        if (confirming) setError(result.error);
        else toast.error(result.error);
        return;
      }
      setConfirming(null);
      setReason("");
      toast.success(result.message ?? "Updated");
      router.refresh();
    });
  };

  const buttons = allowed.filter((s): s is Exclude<AppointmentStatus, "PENDING"> => s !== "PENDING");
  if (buttons.length === 0) return null;
  const active = confirming && confirming !== "PENDING" ? ACTIONS[confirming] : null;

  return (
    <div className="flex flex-wrap gap-2">
      {buttons.map((to) => {
        const a = ACTIONS[to];
        const Icon = a.icon;
        return (
          <Button
            key={to}
            size={size}
            variant={a.variant}
            disabled={pending}
            className={to === "CANCELLED" || to === "NO_SHOW" ? "text-destructive hover:text-destructive" : undefined}
            onClick={() => (a.confirm ? (setError(null), setConfirming(to)) : run(to))}
          >
            {pending && !confirming ? <Spinner /> : <Icon />}
            {a.label}
          </Button>
        );
      })}

      <AlertDialog open={confirming !== null} onOpenChange={(open) => !open && !pending && setConfirming(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {active?.label} {reference}?
            </AlertDialogTitle>
            <AlertDialogDescription>{active?.confirm}</AlertDialogDescription>
          </AlertDialogHeader>
          {confirming === "CANCELLED" && (
            <div className="space-y-2">
              <Label htmlFor="staff-cancel-reason">Reason (shown to the customer)</Label>
              <Textarea
                id="staff-cancel-reason"
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                maxLength={300}
                rows={3}
                placeholder="e.g. Barber is unwell today — we'll help you rebook."
              />
            </div>
          )}
          <FormAlert message={error} />
          <AlertDialogFooter>
            <AlertDialogCancel disabled={pending}>Back</AlertDialogCancel>
            <Button
              variant="destructive"
              disabled={pending || (confirming === "CANCELLED" && reason.trim().length < 3)}
              onClick={() => confirming && run(confirming)}
            >
              {pending && <Spinner />} {active?.label}
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

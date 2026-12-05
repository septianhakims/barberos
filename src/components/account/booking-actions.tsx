"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { CalendarX2 } from "lucide-react";
import { toast } from "sonner";
import { isRedirectError } from "next/dist/client/components/redirect-error";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Spinner } from "@/components/ui/spinner";
import { Textarea } from "@/components/ui/textarea";
import { FormAlert } from "@/components/forms/form-fields";
import { cancelBookingAction, rescheduleBookingAction } from "@/server/actions/booking";

/** BK-009: cancel with an optional reason, behind a confirmation dialog. */
export function CancelBookingButton({ reference, when }: { reference: string; when: string }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const confirm = () => {
    setError(null);
    startTransition(async () => {
      try {
        const result = await cancelBookingAction({ reference, reason });
        if (!result.ok) {
          setError(result.error);
          return;
        }
        setOpen(false);
        toast.success(result.message ?? "Booking cancelled.");
        router.refresh();
      } catch (err) {
        if (isRedirectError(err)) throw err;
        setError("Something went wrong. Please try again.");
      }
    });
  };

  return (
    <AlertDialog open={open} onOpenChange={(v) => !pending && setOpen(v)}>
      <AlertDialogTrigger asChild>
        <Button variant="outline" className="border-destructive/40 text-destructive hover:bg-destructive/10 hover:text-destructive">
          <CalendarX2 /> Cancel booking
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Cancel {reference}?</AlertDialogTitle>
          <AlertDialogDescription>
            Your appointment on {when} will be cancelled and the time released for other guests. This can&apos;t be undone.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <div className="space-y-2">
          <Label htmlFor="cancel-reason">Reason (optional)</Label>
          <Textarea
            id="cancel-reason"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            maxLength={300}
            rows={3}
            placeholder="Let us know why — it helps us improve."
          />
        </div>
        <FormAlert message={error} />
        <AlertDialogFooter>
          <AlertDialogCancel disabled={pending}>Keep booking</AlertDialogCancel>
          <Button variant="destructive" onClick={confirm} disabled={pending}>
            {pending && <Spinner />} Cancel booking
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

/** BK-010: confirm the move to the selected slot. Redirects back to the booking on success. */
export function ConfirmRescheduleButton({ reference, date, time }: { reference: string; date: string; time: string }) {
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const submit = () => {
    setError(null);
    startTransition(async () => {
      try {
        const result = await rescheduleBookingAction({ reference, date, time });
        if (result && !result.ok) setError(result.error);
      } catch (err) {
        if (isRedirectError(err)) throw err;
        setError("Something went wrong. Please try again.");
      }
    });
  };

  return (
    <div className="space-y-3">
      <FormAlert message={error} />
      <Button size="lg" className="w-full" onClick={submit} disabled={pending}>
        {pending && <Spinner />} Confirm new time
      </Button>
    </div>
  );
}

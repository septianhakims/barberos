"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Controller, useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Banknote, QrCode, Undo2, Wallet } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Field, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Spinner } from "@/components/ui/spinner";
import { FormAlert, TextField } from "@/components/forms/form-fields";
import { useActionForm } from "@/components/forms/use-action-form";
import { recordPaymentAction, refundPaymentAction } from "@/server/actions/management";
import {
  recordPaymentSchema,
  refundSchema,
  type RecordPaymentInput,
  type RefundInput,
} from "@/lib/validation/admin";
import { formatRupiah } from "@/lib/format";
import { cn } from "@/lib/utils";

/**
 * TC-009. Staff record a payment only after they have received it: choosing a
 * method here confirms the money arrived (PRD §4.9: no gateway in the MVP).
 */
export function RecordPaymentDialog({ reference, amount }: { reference: string; amount: number }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const form = useForm<RecordPaymentInput>({
    resolver: zodResolver(recordPaymentSchema, undefined, { raw: true }),
    defaultValues: { reference, method: "CASH", discount: "0", paymentRef: "", notes: "" },
  });
  const method = useWatch({ control: form.control, name: "method" });
  const discount = Number(useWatch({ control: form.control, name: "discount" }) || 0);
  const total = Math.max(0, amount - (Number.isFinite(discount) ? discount : 0));

  const { submit, pending, formError } = useActionForm(form, recordPaymentAction, {
    onSuccess: ({ message }) => {
      toast.success(message ?? "Payment recorded");
      setOpen(false);
      form.reset();
      router.refresh();
    },
  });

  return (
    <Dialog open={open} onOpenChange={(v) => !pending && setOpen(v)}>
      <DialogTrigger asChild>
        <Button>
          <Wallet /> Record payment
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Record payment · {reference}</DialogTitle>
          <DialogDescription>Only record a payment after you have received it at the counter.</DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} noValidate className="space-y-5">
          <FormAlert message={formError} />
          <Controller
            control={form.control}
            name="method"
            render={({ field, fieldState }) => (
              <Field data-invalid={fieldState.invalid || undefined}>
                <FieldLabel>Method</FieldLabel>
                <RadioGroup value={field.value} onValueChange={field.onChange} className="grid grid-cols-2 gap-3">
                  {(
                    [
                      { value: "CASH", label: "Cash", icon: Banknote },
                      { value: "QRIS", label: "QRIS", icon: QrCode },
                    ] as const
                  ).map((m) => (
                    <label
                      key={m.value}
                      htmlFor={`pay-${m.value}`}
                      className={cn(
                        "flex cursor-pointer items-center gap-3 rounded-md border p-3 text-sm",
                        field.value === m.value ? "border-primary bg-primary/5" : "border-border",
                      )}
                    >
                      <RadioGroupItem id={`pay-${m.value}`} value={m.value} />
                      <m.icon className="size-4 text-muted-foreground" /> {m.label}
                    </label>
                  ))}
                </RadioGroup>
                {fieldState.error && <FieldError errors={[fieldState.error]} />}
              </Field>
            )}
          />
          <FieldGroup>
            <TextField control={form.control} name="discount" label="Discount (Rp)" type="number" min={0} step={1000} inputMode="numeric" />
            {method === "QRIS" && (
              <TextField
                control={form.control}
                name="paymentRef"
                label="QRIS reference"
                description="From the payment confirmation on the merchant app."
              />
            )}
            <TextField control={form.control} name="notes" label="Notes (optional)" />
          </FieldGroup>
          <div className="flex items-baseline justify-between border-t border-border pt-4">
            <span className="text-sm text-muted-foreground">
              Bill {formatRupiah(amount)}
              {discount > 0 && ` − ${formatRupiah(discount)}`}
            </span>
            <span className="font-display text-2xl tabular-nums">{formatRupiah(total)}</span>
          </div>
          <DialogFooter>
            <Button type="submit" disabled={pending}>
              {pending && <Spinner />} Confirm payment received
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function RefundDialog({ transactionId, refundable }: { transactionId: string; refundable: number }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const form = useForm<RefundInput>({
    resolver: zodResolver(refundSchema, undefined, { raw: true }),
    defaultValues: { transactionId, amount: String(refundable), reason: "" },
  });
  const { submit, pending, formError } = useActionForm(form, refundPaymentAction, {
    onSuccess: ({ message }) => {
      toast.success(message ?? "Refund recorded");
      setOpen(false);
      router.refresh();
    },
  });

  return (
    <Dialog open={open} onOpenChange={(v) => !pending && setOpen(v)}>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm">
          <Undo2 /> Refund
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Record a refund</DialogTitle>
          <DialogDescription>
            Up to {formatRupiah(refundable)}. Hand the money back first, then record it here. This is logged.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} noValidate className="space-y-5">
          <FormAlert message={formError} />
          <FieldGroup>
            <TextField control={form.control} name="amount" label="Amount (Rp)" type="number" min={1} max={refundable} inputMode="numeric" />
            <TextField control={form.control} name="reason" label="Reason" />
          </FieldGroup>
          <DialogFooter>
            <Button type="submit" variant="destructive" disabled={pending}>
              {pending && <Spinner />} Record refund
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

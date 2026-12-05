"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { Spinner } from "@/components/ui/spinner";
import { Textarea } from "@/components/ui/textarea";
import { FormAlert } from "@/components/forms/form-fields";
import { useActionForm } from "@/components/forms/use-action-form";
import { addCustomerNoteAction, deleteCustomerNoteAction } from "@/server/actions/management";
import { customerNoteSchema, type CustomerNoteInput } from "@/lib/validation/admin";
import { formatInShopTz } from "@/lib/format";

type Note = { id: string; body: string; createdAt: Date; author: { name: string } | null };

/** Staff-only service preferences for a customer (PRD §4.8). Deleting is admin-only. */
export function CustomerNotes({ customerId, notes, canDelete }: { customerId: string; notes: Note[]; canDelete: boolean }) {
  const router = useRouter();
  const form = useForm<CustomerNoteInput>({ resolver: zodResolver(customerNoteSchema), defaultValues: { customerId, body: "" } });
  const { submit, pending, formError } = useActionForm(form, addCustomerNoteAction, {
    onSuccess: () => {
      toast.success("Note saved");
      form.reset({ customerId, body: "" });
      router.refresh();
    },
  });
  const [deleting, setDeleting] = useState<string | null>(null);
  const [, startTransition] = useTransition();

  return (
    <div className="space-y-4">
      {notes.length === 0 ? (
        <p className="text-sm text-muted-foreground">No notes yet.</p>
      ) : (
        <ul className="space-y-3">
          {notes.map((n) => (
            <li key={n.id} className="rounded-md bg-muted/40 p-3 text-sm">
              <div className="flex items-start justify-between gap-3">
                <p className="whitespace-pre-line">{n.body}</p>
                {canDelete && (
                  <Button
                    variant="ghost"
                    size="icon"
                    className="-mt-1 -mr-1 size-7"
                    aria-label="Delete note"
                    disabled={deleting === n.id}
                    onClick={() => {
                      setDeleting(n.id);
                      startTransition(async () => {
                        const result = await deleteCustomerNoteAction(n.id);
                        setDeleting(null);
                        if (result.ok) toast.success("Note deleted");
                        else toast.error(result.error);
                        router.refresh();
                      });
                    }}
                  >
                    {deleting === n.id ? <Spinner /> : <Trash2 />}
                  </Button>
                )}
              </div>
              <p className="mt-1 text-xs text-muted-foreground">
                {n.author?.name ?? "Staff"} · {formatInShopTz(n.createdAt, "d MMM yyyy")}
              </p>
            </li>
          ))}
        </ul>
      )}
      <form onSubmit={submit} noValidate className="space-y-3">
        <FormAlert message={formError} />
        <Controller
          control={form.control}
          name="body"
          render={({ field, fieldState }) => (
            <Field data-invalid={fieldState.invalid || undefined}>
              <FieldLabel htmlFor="note-body">Add a note</FieldLabel>
              <Textarea id="note-body" rows={2} maxLength={1000} placeholder="e.g. Prefers #2 on the sides, sensitive scalp." {...field} />
              {fieldState.error && <FieldError errors={[fieldState.error]} />}
            </Field>
          )}
        />
        <Button type="submit" size="sm" variant="outline" disabled={pending}>
          {pending && <Spinner />} Save note
        </Button>
      </form>
    </div>
  );
}

"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Pencil, Plus } from "lucide-react";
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
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Spinner } from "@/components/ui/spinner";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { FormAlert, TextField } from "@/components/forms/form-fields";
import { useActionForm } from "@/components/forms/use-action-form";
import { fieldClass } from "@/components/dashboard/ui";
import { createCategoryAction, saveServiceAction } from "@/server/actions/management";
import { categorySchema, serviceSchema, type CategoryInput, type ServiceInput } from "@/lib/validation/admin";
import { cn } from "@/lib/utils";

export type EditableService = {
  id: string;
  name: string;
  description: string | null;
  durationMinutes: number;
  price: number;
  categoryId: string | null;
  isActive: boolean;
  isFeatured: boolean;
  sortOrder: number;
};

/** Create or edit a service (PRD §4.7). Price/duration edits never touch past bookings (snapshots). */
export function ServiceDialog({
  service,
  categories,
  nextSortOrder,
}: {
  service?: EditableService;
  categories: { id: string; name: string }[];
  nextSortOrder?: number;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const defaults: ServiceInput = service
    ? {
        id: service.id,
        name: service.name,
        description: service.description ?? "",
        durationMinutes: String(service.durationMinutes),
        price: String(service.price),
        categoryId: service.categoryId ?? "",
        isActive: service.isActive,
        isFeatured: service.isFeatured,
        sortOrder: String(service.sortOrder),
      }
    : {
        name: "",
        description: "",
        durationMinutes: "30",
        price: "",
        categoryId: categories[0]?.id ?? "",
        isActive: true,
        isFeatured: false,
        sortOrder: String(nextSortOrder ?? 0),
      };
  const form = useForm<ServiceInput>({ resolver: zodResolver(serviceSchema, undefined, { raw: true }), defaultValues: defaults });
  const { submit, pending, formError } = useActionForm(form, saveServiceAction, {
    onSuccess: ({ message }) => {
      toast.success(message ?? "Saved");
      setOpen(false);
      if (!service) form.reset(defaults);
      router.refresh();
    },
  });

  return (
    <Dialog open={open} onOpenChange={(v) => !pending && setOpen(v)}>
      <DialogTrigger asChild>
        {service ? (
          <Button variant="ghost" size="sm" aria-label={`Edit ${service.name}`}>
            <Pencil /> Edit
          </Button>
        ) : (
          <Button>
            <Plus /> New service
          </Button>
        )}
      </DialogTrigger>
      <DialogContent className="max-h-[90svh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{service ? `Edit ${service.name}` : "New service"}</DialogTitle>
          <DialogDescription>Changes apply to new bookings. Existing bookings keep the price they were booked at.</DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} noValidate className="space-y-5">
          <FormAlert message={formError} />
          <FieldGroup>
            <TextField control={form.control} name="name" label="Name" />
            <Controller
              control={form.control}
              name="description"
              render={({ field }) => (
                <Field>
                  <FieldLabel htmlFor="svc-description">Description</FieldLabel>
                  <Textarea id="svc-description" rows={3} maxLength={1000} {...field} value={field.value ?? ""} />
                </Field>
              )}
            />
            <div className="grid grid-cols-2 gap-4">
              <TextField control={form.control} name="durationMinutes" label="Duration (min)" type="number" min={5} step={5} />
              <TextField control={form.control} name="price" label="Price (Rp)" type="number" min={0} step={1000} />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <Controller
                control={form.control}
                name="categoryId"
                render={({ field }) => (
                  <Field>
                    <FieldLabel htmlFor="svc-category">Category</FieldLabel>
                    <select id="svc-category" {...field} className={cn(fieldClass, "h-11 bg-background")}>
                      <option value="">No category</option>
                      {categories.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                        </option>
                      ))}
                    </select>
                  </Field>
                )}
              />
              <TextField control={form.control} name="sortOrder" label="Menu order" type="number" min={0} />
            </div>
            <SwitchRow control={form.control} name="isActive" label="Active" hint="Inactive services can't be booked." />
            <SwitchRow control={form.control} name="isFeatured" label="Signature" hint="Highlighted on the website menu." />
          </FieldGroup>
          <DialogFooter>
            <Button type="submit" disabled={pending}>
              {pending && <Spinner />} {service ? "Save changes" : "Create service"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function SwitchRow({
  control,
  name,
  label,
  hint,
}: {
  control: ReturnType<typeof useForm<ServiceInput>>["control"];
  name: "isActive" | "isFeatured";
  label: string;
  hint: string;
}) {
  return (
    <Controller
      control={control}
      name={name}
      render={({ field }) => (
        <label htmlFor={`svc-${name}`} className="flex items-center justify-between gap-4 rounded-md border border-border p-3">
          <span>
            <span className="block text-sm">{label}</span>
            <span className="block text-xs text-muted-foreground">{hint}</span>
          </span>
          <Switch id={`svc-${name}`} checked={field.value} onCheckedChange={field.onChange} />
        </label>
      )}
    />
  );
}

export function CategoryForm() {
  const router = useRouter();
  const form = useForm<CategoryInput>({ resolver: zodResolver(categorySchema), defaultValues: { name: "" } });
  const { submit, pending, formError } = useActionForm(form, createCategoryAction, {
    onSuccess: ({ message }) => {
      toast.success(message ?? "Category created");
      form.reset();
      router.refresh();
    },
  });
  return (
    <form onSubmit={submit} noValidate className="flex flex-wrap items-end gap-3">
      <TextField control={form.control} name="name" label="New category" className="w-56" />
      <Button type="submit" variant="outline" disabled={pending}>
        {pending && <Spinner />} Add category
      </Button>
      <FormAlert message={formError} />
    </form>
  );
}

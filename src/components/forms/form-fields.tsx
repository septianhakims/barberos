"use client";

import { useState, type ComponentProps } from "react";
import { Controller, type Control, type FieldPath, type FieldValues } from "react-hook-form";
import { Eye, EyeOff } from "lucide-react";
import { Field, FieldDescription, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

type TextFieldProps<T extends FieldValues> = {
  control: Control<T>;
  name: FieldPath<T>;
  label: string;
  description?: string;
  className?: string;
} & Omit<ComponentProps<typeof Input>, "name" | "defaultValue" | "value" | "onChange" | "onBlur">;

/** Labelled text input bound to React Hook Form, with accessible error wiring. */
export function TextField<T extends FieldValues>({
  control,
  name,
  label,
  description,
  className,
  type,
  ...inputProps
}: TextFieldProps<T>) {
  const [reveal, setReveal] = useState(false);
  const isPassword = type === "password";

  return (
    <Controller
      control={control}
      name={name}
      render={({ field, fieldState }) => {
        const id = `field-${name}`;
        const describedBy = [description ? `${id}-desc` : null, fieldState.error ? `${id}-err` : null]
          .filter(Boolean)
          .join(" ");
        return (
          <Field data-invalid={fieldState.invalid || undefined} className={className}>
            <FieldLabel htmlFor={id}>{label}</FieldLabel>
            <div className="relative">
              <Input
                {...inputProps}
                {...field}
                value={field.value ?? ""}
                id={id}
                type={isPassword && reveal ? "text" : type}
                aria-invalid={fieldState.invalid || undefined}
                aria-describedby={describedBy || undefined}
                className={cn("h-11 rounded-md px-3.5 text-[0.95rem]", isPassword && "pr-11", inputProps.disabled && "opacity-60")}
              />
              {isPassword && (
                <button
                  type="button"
                  onClick={() => setReveal((v) => !v)}
                  className="absolute inset-y-0 right-0 grid w-11 place-items-center text-muted-foreground transition-colors hover:text-foreground"
                  aria-label={reveal ? "Hide password" : "Show password"}
                  aria-pressed={reveal}
                >
                  {reveal ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                </button>
              )}
            </div>
            {description && <FieldDescription id={`${id}-desc`}>{description}</FieldDescription>}
            {fieldState.error && <FieldError id={`${id}-err`} errors={[fieldState.error]} />}
          </Field>
        );
      }}
    />
  );
}

/** Form-level error banner (e.g. "Incorrect email or password"). */
export function FormAlert({ message, tone = "error" }: { message?: string | null; tone?: "error" | "success" }) {
  if (!message) return null;
  return (
    <div
      role={tone === "error" ? "alert" : "status"}
      className={cn(
        "border px-4 py-3 text-sm",
        tone === "error"
          ? "border-destructive/40 bg-destructive/10 text-destructive"
          : "border-success/40 bg-success/10 text-success",
      )}
    >
      {message}
    </div>
  );
}

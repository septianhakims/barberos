import Link from "next/link";
import { Check } from "lucide-react";
import { bookingHref, type BookingQuery, type BookingStep } from "@/lib/validation/booking";
import { cn } from "@/lib/utils";

const STEPS: { key: BookingStep; label: string }[] = [
  { key: "service", label: "Service" },
  { key: "barber", label: "Barber" },
  { key: "schedule", label: "Date & time" },
  { key: "confirmation", label: "Confirm" },
];

/** Progress indicator for the booking flow. Completed steps link back with the current selection kept. */
export function BookingSteps({ current, query }: { current: BookingStep; query: Partial<BookingQuery> }) {
  const currentIndex = STEPS.findIndex((s) => s.key === current);

  return (
    <nav aria-label="Booking progress" className="border-b border-border">
      <ol className="flex">
        {STEPS.map((step, i) => {
          const done = i < currentIndex;
          const active = i === currentIndex;
          const content = (
            <>
              <span
                className={cn(
                  "grid size-6 shrink-0 place-items-center rounded-full border font-mono text-[0.7rem]",
                  active && "border-primary bg-primary text-primary-foreground",
                  done && "border-primary/60 text-primary",
                  !active && !done && "border-border text-muted-foreground",
                )}
              >
                {done ? <Check className="size-3.5" aria-hidden /> : i + 1}
              </span>
              <span className={cn("hidden truncate sm:inline", active ? "text-foreground" : "text-muted-foreground")}>
                {step.label}
              </span>
            </>
          );
          return (
            <li
              key={step.key}
              className={cn("relative flex-1 pb-4", active && "after:absolute after:inset-x-0 after:-bottom-px after:h-px after:bg-primary")}
            >
              {done ? (
                <Link
                  href={bookingHref(step.key, query)}
                  className="flex items-center gap-3 text-sm transition-colors hover:text-foreground"
                >
                  {content}
                  <span className="sr-only">(completed, go back)</span>
                </Link>
              ) : (
                <span aria-current={active ? "step" : undefined} className="flex items-center gap-3 text-sm">
                  {content}
                  {active && <span className="sr-only sm:hidden">{step.label}</span>}
                </span>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

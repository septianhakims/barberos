import Link from "next/link";
import { cn } from "@/lib/utils";

/** BARBEROS wordmark with a small brass diamond monogram. */
export function Logo({ className }: { className?: string }) {
  return (
    <Link
      href="/"
      aria-label="BARBEROS — home"
      className={cn("group inline-flex items-center gap-3", className)}
    >
      <span
        aria-hidden
        className="grid size-7 rotate-45 place-items-center border border-primary/70 transition-colors group-hover:bg-primary/10"
      >
        <span className="-rotate-45 font-display text-sm leading-none text-primary">B</span>
      </span>
      <span className="font-display text-xl tracking-[0.18em] text-foreground">BARBEROS</span>
    </Link>
  );
}

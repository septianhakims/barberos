import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * Small server-rendered building blocks for dashboard pages: stat tiles,
 * panels, GET filter bars and pagination (all plain links/forms, so they work
 * without client JavaScript).
 */

export function StatGrid({ items, className }: { items: { label: string; value: string; hint?: string }[]; className?: string }) {
  return (
    <dl className={cn("grid grid-cols-2 gap-px overflow-hidden rounded-lg border border-border bg-border xl:grid-cols-4", className)}>
      {items.map((k) => (
        <div key={k.label} className="bg-card p-5">
          <dt className="text-sm text-muted-foreground">{k.label}</dt>
          <dd className="mt-2 font-display text-2xl tabular-nums sm:text-3xl">{k.value}</dd>
          {k.hint && <p className="mt-1 text-xs text-muted-foreground">{k.hint}</p>}
        </div>
      ))}
    </dl>
  );
}

export function Panel({
  title,
  description,
  actions,
  children,
  className,
}: {
  title: string;
  description?: React.ReactNode;
  actions?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <section className={cn("rounded-lg border border-border bg-card", className)}>
      <header className="flex flex-wrap items-start justify-between gap-3 border-b border-border px-5 py-4">
        <div>
          <h2 className="text-base font-medium">{title}</h2>
          {description && <p className="mt-0.5 text-sm text-muted-foreground">{description}</p>}
        </div>
        {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
      </header>
      <div className="p-5">{children}</div>
    </section>
  );
}

export function EmptyState({ children }: { children: React.ReactNode }) {
  return <p className="rounded-lg border border-dashed border-border p-8 text-center text-sm text-muted-foreground">{children}</p>;
}

export const fieldClass =
  "h-9 rounded-md border border-input bg-transparent px-3 text-sm outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50";

/** Native <select> styled like the inputs; works inside plain GET forms. */
export function NativeSelect({
  label,
  className,
  children,
  ...props
}: React.ComponentProps<"select"> & { label: string }) {
  return (
    <label className="flex flex-col gap-1.5 text-xs text-muted-foreground">
      {label}
      <select {...props} className={cn(fieldClass, "bg-background pr-8 text-foreground", className)}>
        {children}
      </select>
    </label>
  );
}

export function FilterInput({ label, className, ...props }: React.ComponentProps<"input"> & { label: string }) {
  return (
    <label className="flex flex-col gap-1.5 text-xs text-muted-foreground">
      {label}
      <input {...props} className={cn(fieldClass, "text-foreground", className)} />
    </label>
  );
}

/** GET form: filters live in the URL, so results are linkable and the back button works. */
export function FilterBar({ children, resetHref }: { children: React.ReactNode; resetHref: string }) {
  return (
    <form method="get" className="mb-6 flex flex-wrap items-end gap-3 rounded-lg border border-border bg-card p-4">
      {children}
      <div className="flex gap-2">
        <button type="submit" className="h-9 rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground hover:bg-primary/90">
          Apply
        </button>
        <Link href={resetHref} className="inline-flex h-9 items-center rounded-md px-3 text-sm text-muted-foreground hover:text-foreground">
          Reset
        </Link>
      </div>
    </form>
  );
}

export function Pagination({
  page,
  pages,
  total,
  hrefFor,
}: {
  page: number;
  pages: number;
  total: number;
  hrefFor: (page: number) => string;
}) {
  if (pages <= 1) return <p className="mt-4 text-sm text-muted-foreground">{total} result{total === 1 ? "" : "s"}</p>;
  const linkClass = "inline-flex h-9 items-center gap-1 rounded-md border border-border px-3 text-sm hover:border-primary/50";
  return (
    <nav aria-label="Pagination" className="mt-4 flex items-center justify-between gap-4 text-sm">
      <p className="text-muted-foreground">
        Page {page} of {pages} · {total} results
      </p>
      <div className="flex gap-2">
        {page > 1 ? (
          <Link href={hrefFor(page - 1)} className={linkClass} rel="prev">
            <ChevronLeft className="size-4" /> Previous
          </Link>
        ) : null}
        {page < pages ? (
          <Link href={hrefFor(page + 1)} className={linkClass} rel="next">
            Next <ChevronRight className="size-4" />
          </Link>
        ) : null}
      </div>
    </nav>
  );
}

type SearchParamsRecord = Record<string, string | string[] | undefined>;

/** First value of a search param. */
export function param(sp: SearchParamsRecord, key: string): string | undefined {
  const v = sp[key];
  return Array.isArray(v) ? v[0] : v;
}

/** Positive integer page from search params. */
export function pageParam(sp: SearchParamsRecord): number {
  const n = Number(param(sp, "page"));
  return Number.isInteger(n) && n > 0 ? Math.min(n, 10_000) : 1;
}

/** Build `path?query` keeping the given params (empty values dropped). */
export function withParams(path: string, params: Record<string, string | number | null | undefined>): string {
  const q = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) if (v !== null && v !== undefined && v !== "") q.set(k, String(v));
  const s = q.toString();
  return s ? `${path}?${s}` : path;
}

"use client";

import Link from "next/link";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/**
 * Shared body for route error boundaries. Server errors arrive without their
 * message in production; the digest matches the server log line written by
 * `src/instrumentation.ts`.
 */
export function ErrorState({
  error,
  retry,
  homeHref = "/",
  homeLabel = "Back to home",
  className,
}: {
  error: unknown;
  retry: () => void;
  homeHref?: string;
  homeLabel?: string;
  className?: string;
}) {
  const digest = typeof error === "object" && error !== null && "digest" in error ? String(error.digest) : null;
  return (
    <section role="alert" className={cn("mx-auto flex max-w-xl flex-col items-center px-6 py-24 text-center", className)}>
      <p className="eyebrow">Something went wrong</p>
      <h1 className="mt-6 font-display text-4xl sm:text-5xl">We dropped the comb.</h1>
      <p className="mt-6 text-muted-foreground">
        This page couldn&apos;t load right now. Nothing you entered was lost; please try again.
        {digest && <span className="mt-2 block font-mono text-xs">Ref: {digest}</span>}
      </p>
      <div className="mt-10 flex flex-wrap justify-center gap-3">
        <Button size="lg" onClick={retry}>
          Try again
        </Button>
        <Button asChild size="lg" variant="outline">
          <Link href={homeHref}>{homeLabel}</Link>
        </Button>
      </div>
    </section>
  );
}

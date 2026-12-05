import type { Metadata } from "next";
import Link from "next/link";
import { ShieldAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import { safeNextPath } from "@/lib/roles";

export const metadata: Metadata = { title: "Access denied", robots: { index: false } };

/** Shown when a signed-in user opens an area their role may not access (TC-005). */
export default async function ForbiddenPage({ searchParams }: PageProps<"/forbidden">) {
  const { home } = await searchParams;
  const homeHref = safeNextPath(typeof home === "string" ? home : null) ?? "/";

  return (
    <main className="grain flex flex-1 flex-col items-center justify-center px-6 py-32 text-center">
      <ShieldAlert className="size-10 text-primary" aria-hidden />
      <p className="eyebrow mt-6">Error 403</p>
      <h1 className="mt-4 font-display text-5xl sm:text-7xl">Staff only.</h1>
      <p className="mt-6 max-w-md text-muted-foreground">
        Your account doesn&apos;t have access to this area. If you think this is a mistake, ask the shop
        administrator.
      </p>
      <div className="mt-10 flex flex-wrap justify-center gap-3">
        <Button asChild size="lg">
          <Link href={homeHref}>Go to my area</Link>
        </Button>
        <Button asChild size="lg" variant="outline">
          <Link href="/">Back to home</Link>
        </Button>
      </div>
    </main>
  );
}

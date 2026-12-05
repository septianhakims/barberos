import Link from "next/link";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <main className="grain flex flex-1 flex-col items-center justify-center px-6 py-32 text-center">
      <p className="eyebrow">Error 404</p>
      <h1 className="mt-6 font-display text-6xl sm:text-8xl">Wrong chair.</h1>
      <p className="mt-6 max-w-md text-muted-foreground">
        The page you&apos;re looking for doesn&apos;t exist or has moved.
      </p>
      <div className="mt-10 flex flex-wrap justify-center gap-3">
        <Button asChild size="lg">
          <Link href="/">Back to home</Link>
        </Button>
        <Button asChild size="lg" variant="outline">
          <Link href="/services">See services</Link>
        </Button>
      </div>
    </main>
  );
}

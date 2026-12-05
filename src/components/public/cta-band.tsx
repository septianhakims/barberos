import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Reveal } from "@/components/motion/reveal";
import { Button } from "@/components/ui/button";
import { BOOKING_HREF } from "./nav-links";

export function CtaBand({
  title = "Your chair is waiting.",
  description = "Choose your service, your barber and a time that suits you. Confirmation is instant.",
}: {
  title?: string;
  description?: string;
}) {
  return (
    <section className="grain relative overflow-hidden border-t border-border bg-card/40">
      <div
        aria-hidden
        className="pointer-events-none absolute -right-40 -bottom-60 size-[36rem] rounded-full bg-primary/10 blur-[120px]"
      />
      <Reveal className="mx-auto flex max-w-7xl flex-col items-start gap-10 px-5 py-24 sm:px-8 lg:flex-row lg:items-end lg:justify-between lg:py-28">
        <div className="max-w-2xl">
          <h2 data-reveal className="font-display text-5xl leading-[1] text-balance sm:text-6xl lg:text-7xl">
            {title}
          </h2>
          <p data-reveal className="mt-6 max-w-lg text-lg text-muted-foreground">
            {description}
          </p>
        </div>
        <Button data-reveal asChild size="lg" className="group h-14 px-10 text-base">
          <Link href={BOOKING_HREF}>
            Book appointment
            <ArrowRight className="transition-transform duration-300 group-hover:translate-x-1" />
          </Link>
        </Button>
      </Reveal>
    </section>
  );
}

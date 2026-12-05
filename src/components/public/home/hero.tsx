"use client";

import { useRef } from "react";
import Image from "next/image";
import Link from "next/link";
import { ArrowRight, Star } from "lucide-react";
import { gsap, useGSAP } from "@/lib/gsap";
import { introDelay } from "@/lib/motion";
import { Button } from "@/components/ui/button";
import { OpenStatus } from "@/components/public/open-status";
import { BOOKING_HREF } from "@/components/public/nav-links";
import type { OpeningHoursRow } from "@/lib/hours";

type HeroProps = {
  imageUrl: string;
  address: string | null;
  hours: OpeningHoursRow[];
  stats: { averageRating: number; reviewCount: number; completedCuts: number; barberCount: number };
};

/**
 * Landing hero.
 * The copy column enters with the CSS `.intro` animation, so the headline (the
 * LCP element) paints with the first frame instead of waiting for JS. GSAP then
 * wipes the portrait frame open (clip-path) while the photo settles from a slight
 * zoom, and on scroll the photo drifts and the headline lifts away (scrubbed).
 * Reduced-motion users get the final state.
 */
export function Hero({ imageUrl, address, hours, stats }: HeroProps) {
  const root = useRef<HTMLElement>(null);

  useGSAP(
    () => {
      const mm = gsap.matchMedia();

      mm.add("(prefers-reduced-motion: no-preference)", () => {
        const tl = gsap.timeline({ defaults: { ease: "expo.out", duration: 1.4 } });
        tl.fromTo(
          ".hero-frame",
          { autoAlpha: 1, clipPath: "inset(100% 0% 0% 0%)" },
          { clipPath: "inset(0% 0% 0% 0%)", duration: 1.6, ease: "expo.inOut" },
        )
          .from(".hero-photo", { scale: 1.3, duration: 2.2, ease: "expo.out" }, 0.2)
          .fromTo(".hero-fade", { autoAlpha: 0, y: 24 }, { autoAlpha: 1, y: 0, duration: 1 }, 0.8);

        // Scroll-out parallax (separate top-level tweens, per ScrollTrigger best practice).
        gsap.to(".hero-photo-drift", {
          yPercent: 14,
          ease: "none",
          scrollTrigger: { trigger: root.current, start: "top top", end: "bottom top", scrub: true },
        });
        gsap.to(".hero-copy", {
          yPercent: -18,
          autoAlpha: 0.2,
          ease: "none",
          scrollTrigger: { trigger: root.current, start: "top top", end: "bottom top", scrub: true },
        });
      });

      mm.add("(prefers-reduced-motion: reduce)", () => {
        gsap.set([".hero-frame", ".hero-fade"], { autoAlpha: 1 });
      });
    },
    { scope: root },
  );

  const rating = stats.averageRating > 0 ? stats.averageRating.toFixed(1) : null;

  return (
    <section
      ref={root}
      data-reveal-root
      className="grain relative isolate flex min-h-svh items-end overflow-hidden pt-28 pb-14 lg:items-center lg:pb-0"
    >
      {/* Ambient brass glow */}
      <div
        aria-hidden
        className="pointer-events-none absolute -top-40 -left-40 -z-10 size-[42rem] rounded-full bg-primary/10 blur-[140px]"
      />

      <div className="mx-auto grid w-full max-w-7xl gap-12 px-5 sm:px-8 lg:grid-cols-12 lg:items-center lg:gap-8">
        <div className="hero-copy relative z-10 lg:col-span-7">
          <p className="intro eyebrow flex items-center gap-3">
            <span className="inline-block h-px w-10 bg-primary" />
            Premium barbershop · Jakarta
          </p>

          <h1
            style={introDelay(60)}
            className="intro mt-7 font-display text-[clamp(3.25rem,9vw,8.5rem)] leading-[0.92] tracking-[-0.02em] text-foreground"
          >
            Sharp cuts.
            <br />
            <em className="text-primary not-italic sm:italic">Quiet</em> confidence.
          </h1>

          <p
            style={introDelay(160)}
            className="intro mt-8 max-w-md text-base leading-relaxed text-muted-foreground sm:text-lg"
          >
            Precision haircuts, hot-towel shaves and beard work by master barbers. Pick your chair and
            your time — we&apos;ll have the towels warm.
          </p>

          <div style={introDelay(240)} className="intro mt-10 flex flex-wrap items-center gap-4">
            <Button asChild size="lg" className="group h-13 px-8 text-[0.95rem] tracking-wide">
              <Link href={BOOKING_HREF}>
                Book appointment
                <ArrowRight className="transition-transform duration-300 group-hover:translate-x-1" />
              </Link>
            </Button>
            <Button asChild size="lg" variant="outline" className="h-13 px-8 text-[0.95rem]">
              <Link href="/services">View services &amp; prices</Link>
            </Button>
          </div>

          <dl
            style={introDelay(320)}
            className="intro mt-14 grid max-w-lg grid-cols-3 gap-6 border-t border-border pt-6"
          >
            <div>
              <dt className="eyebrow !tracking-[0.2em]">Rating</dt>
              <dd className="mt-2 flex items-center gap-1.5 font-display text-3xl">
                {rating ?? "—"}
                {rating && <Star className="size-4 fill-primary text-primary" aria-label="out of 5 stars" />}
              </dd>
            </div>
            <div>
              <dt className="eyebrow !tracking-[0.2em]">Cuts served</dt>
              <dd className="mt-2 font-display text-3xl tabular-nums">
                {stats.completedCuts.toLocaleString("id-ID")}
              </dd>
            </div>
            <div>
              <dt className="eyebrow !tracking-[0.2em]">Barbers</dt>
              <dd className="mt-2 font-display text-3xl">{stats.barberCount}</dd>
            </div>
          </dl>
        </div>

        <div className="relative lg:col-span-5">
          <div
            data-reveal
            className="hero-frame relative aspect-[4/5] w-full overflow-hidden bg-card sm:aspect-[5/6] lg:aspect-[4/5.4]"
          >
            <div className="hero-photo-drift absolute inset-x-0 -top-[8%] -bottom-[8%]">
              <div className="hero-photo relative size-full">
                <Image
                  src={imageUrl}
                  alt="Barber finishing a precise taper at BARBEROS"
                  fill
                  preload
                  sizes="(min-width: 1024px) 40vw, 100vw"
                  className="object-cover grayscale-[35%] contrast-[1.05]"
                />
              </div>
            </div>
            <div
              aria-hidden
              className="absolute inset-0 bg-gradient-to-t from-background/70 via-transparent to-transparent"
            />
          </div>

          <div
            data-reveal
            className="hero-fade absolute -bottom-6 left-4 right-4 flex flex-col gap-1 border border-border bg-background/85 px-5 py-4 text-sm backdrop-blur-md sm:left-auto sm:right-6 sm:max-w-xs"
          >
            <OpenStatus hours={hours} className="text-foreground" />
            {address && <span className="text-xs text-muted-foreground">{address}</span>}
          </div>
        </div>
      </div>
    </section>
  );
}

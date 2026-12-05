"use client";

import { useRef } from "react";
import { gsap, useGSAP } from "@/lib/gsap";
import { cn } from "@/lib/utils";

type MarqueeProps = {
  items: string[];
  /** Seconds for one full loop. */
  duration?: number;
  className?: string;
};

/**
 * Seamless infinite horizontal ticker. The item list is rendered twice and the
 * track is moved by exactly -50%, so the loop has no visible seam. Scroll
 * velocity briefly speeds it up for a tactile feel. Static for reduced motion.
 */
export function Marquee({ items, duration = 40, className }: MarqueeProps) {
  const root = useRef<HTMLDivElement>(null);
  const track = useRef<HTMLDivElement>(null);

  useGSAP(
    (_context, contextSafe) => {
      const mm = gsap.matchMedia();
      mm.add("(prefers-reduced-motion: no-preference)", () => {
        const loop = gsap.to(track.current, {
          xPercent: -50,
          ease: "none",
          duration,
          repeat: -1,
        });
        // contextSafe: tweens created later (in the handler) join the useGSAP
        // context, so they are reverted with it on unmount.
        const onScroll = contextSafe!(() => {
          gsap.to(loop, { timeScale: 2.5, duration: 0.2, overwrite: true });
          gsap.to(loop, { timeScale: 1, duration: 1.2, delay: 0.2, ease: "power2.out" });
        });
        window.addEventListener("wheel", onScroll, { passive: true });
        return () => window.removeEventListener("wheel", onScroll);
      });
    },
    { scope: root },
  );

  const row = items.map((item, i) => (
    <span key={`${item}-${i}`} className="flex shrink-0 items-center gap-10 pr-10">
      <span>{item}</span>
      <span aria-hidden className="size-1.5 rotate-45 bg-primary/70" />
    </span>
  ));

  return (
    <div ref={root} className={cn("overflow-hidden", className)}>
      <div ref={track} className="flex w-max whitespace-nowrap will-change-transform">
        <div className="flex">{row}</div>
        <div className="flex" aria-hidden>
          {row}
        </div>
      </div>
    </div>
  );
}

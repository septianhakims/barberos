"use client";

import { useRef, type ReactNode } from "react";
import { gsap, useGSAP } from "@/lib/gsap";
import { cn } from "@/lib/utils";

type ParallaxProps = {
  children: ReactNode;
  /** Travel as a percentage of the inner element's height. */
  amount?: number;
  className?: string;
  innerClassName?: string;
};

/**
 * Clips its content and drifts the inner layer vertically while the frame
 * crosses the viewport (scrubbed). The inner layer is oversized so edges never
 * show. Disabled for reduced motion.
 */
export function Parallax({ children, amount = 12, className, innerClassName }: ParallaxProps) {
  const root = useRef<HTMLDivElement>(null);
  const inner = useRef<HTMLDivElement>(null);

  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add("(prefers-reduced-motion: no-preference)", () => {
        gsap.fromTo(
          inner.current,
          { yPercent: -amount / 2 },
          {
            yPercent: amount / 2,
            ease: "none",
            scrollTrigger: { trigger: root.current, start: "top bottom", end: "bottom top", scrub: true },
          },
        );
      });
    },
    { scope: root },
  );

  return (
    <div ref={root} className={cn("relative overflow-hidden", className)}>
      <div
        ref={inner}
        className={cn("absolute inset-x-0 will-change-transform", innerClassName)}
        style={{ top: `-${amount / 2}%`, bottom: `-${amount / 2}%` }}
      >
        {children}
      </div>
    </div>
  );
}

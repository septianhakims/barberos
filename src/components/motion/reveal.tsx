"use client";

import { useRef, type ElementType, type ComponentPropsWithoutRef } from "react";
import { gsap, ScrollTrigger, useGSAP } from "@/lib/gsap";

type RevealProps<T extends ElementType> = {
  as?: T;
  /** Delay before the first child animates, in seconds. */
  delay?: number;
  /** Seconds between children marked with `data-reveal`. */
  stagger?: number;
  /** Vertical travel in px. */
  y?: number;
  /** Animate immediately on mount instead of when scrolled into view. */
  immediate?: boolean;
  /**
   * "group": one trigger for the whole block, children stagger together.
   * "batch": each child animates as it enters the viewport (ScrollTrigger.batch);
   *          best for long lists and grids.
   */
  mode?: "group" | "batch";
} & Omit<ComponentPropsWithoutRef<T>, "as">;

/**
 * Reveals every descendant marked `data-reveal` (or the wrapper itself when it
 * has none) with a short fade-and-rise.
 *
 * - Marks itself `data-reveal-root`, which is what lets the CSS pre-hide its
 *   markers (no flash of content before GSAP runs).
 * - Scoped via useGSAP: selectors never leak, tweens/ScrollTriggers are
 *   reverted on unmount.
 * - Reduced-motion users get content shown instantly (gsap.matchMedia).
 */
export function Reveal<T extends ElementType = "div">({
  as,
  delay = 0,
  stagger = 0.08,
  y = 28,
  immediate = false,
  mode = "group",
  children,
  ...rest
}: RevealProps<T>) {
  const Component: ElementType = as ?? "div";
  const root = useRef<HTMLElement>(null);

  useGSAP(
    () => {
      const el = root.current;
      if (!el) return;
      const marked = gsap.utils.toArray<HTMLElement>("[data-reveal]", el);
      const targets = marked.length > 0 ? marked : [el];

      const mm = gsap.matchMedia();
      mm.add("(prefers-reduced-motion: no-preference)", () => {
        if (mode === "batch" && !immediate) {
          gsap.set(targets, { autoAlpha: 0, y });
          ScrollTrigger.batch(targets, {
            start: "top 90%",
            once: true,
            onEnter: (batch) =>
              gsap.to(batch, { autoAlpha: 1, y: 0, stagger, overwrite: true }),
          });
          return;
        }
        gsap.fromTo(
          targets,
          { autoAlpha: 0, y },
          {
            autoAlpha: 1,
            y: 0,
            delay,
            stagger,
            scrollTrigger: immediate ? undefined : { trigger: el, start: "top 85%", once: true },
          },
        );
      });
      mm.add("(prefers-reduced-motion: reduce)", () => {
        gsap.set(targets, { autoAlpha: 1, y: 0 });
      });
    },
    { scope: root },
  );

  return (
    <Component ref={root} data-reveal-root="" {...rest}>
      {children}
    </Component>
  );
}

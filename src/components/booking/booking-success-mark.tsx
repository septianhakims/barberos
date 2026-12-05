"use client";

import { useRef } from "react";
import { gsap, useGSAP } from "@/lib/gsap";

/** Animated confirmation seal: ring draws, then the check, then a soft pulse. */
export function BookingSuccessMark() {
  const root = useRef<SVGSVGElement>(null);

  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add("(prefers-reduced-motion: no-preference)", () => {
        const ring = root.current?.querySelector<SVGCircleElement>("[data-ring]");
        const check = root.current?.querySelector<SVGPathElement>("[data-check]");
        if (!ring || !check) return;
        const ringLen = ring.getTotalLength();
        const checkLen = check.getTotalLength();
        gsap.set(ring, { strokeDasharray: ringLen, strokeDashoffset: ringLen });
        gsap.set(check, { strokeDasharray: checkLen, strokeDashoffset: checkLen });
        gsap
          .timeline({ delay: 0.15 })
          .to(ring, { strokeDashoffset: 0, duration: 0.9, ease: "power2.inOut" })
          .to(check, { strokeDashoffset: 0, duration: 0.45, ease: "power3.out" }, "-=0.25")
          .fromTo(root.current, { scale: 0.96 }, { scale: 1, duration: 0.6, ease: "back.out(3)", transformOrigin: "50% 50%" }, "-=0.2");
      });
    },
    { scope: root },
  );

  return (
    <svg ref={root} viewBox="0 0 72 72" className="size-20 text-primary" aria-hidden>
      <circle data-ring cx="36" cy="36" r="33" fill="none" stroke="currentColor" strokeWidth="1.5" />
      <path
        data-check
        d="M23 37.5 32 46l17-20"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

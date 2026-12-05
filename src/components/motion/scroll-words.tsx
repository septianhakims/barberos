"use client";

import { useRef } from "react";
import { gsap, SplitText, useGSAP } from "@/lib/gsap";
import { cn } from "@/lib/utils";

type ScrollWordsProps = {
  text: string;
  className?: string;
};

/**
 * Large statement whose words light up one by one as the paragraph scrolls
 * through the viewport (scrubbed). Text stays fully readable without JS or
 * with reduced motion.
 */
export function ScrollWords({ text, className }: ScrollWordsProps) {
  const root = useRef<HTMLParagraphElement>(null);

  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add("(prefers-reduced-motion: no-preference)", () => {
        const split = SplitText.create(root.current, {
          type: "words",
          autoSplit: true,
          onSplit(self) {
            return gsap.fromTo(
              self.words,
              { opacity: 0.16 },
              {
                opacity: 1,
                ease: "none",
                stagger: 0.1,
                scrollTrigger: {
                  trigger: root.current,
                  start: "top 80%",
                  end: "bottom 45%",
                  scrub: 0.6,
                },
              },
            );
          },
        });
        return () => split.revert();
      });
    },
    { scope: root },
  );

  return (
    <p ref={root} className={cn(className)}>
      {text}
    </p>
  );
}

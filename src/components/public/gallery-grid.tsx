"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { gsap, ScrollTrigger, useGSAP } from "@/lib/gsap";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import type { PublicGalleryItem } from "@/server/queries/public";
import { introDelay } from "@/lib/motion";

/** Tiles rendered with the CSS entrance instead of the scroll reveal. */
const ABOVE_FOLD = 3;

/**
 * Masonry gallery with a keyboard-accessible lightbox (←/→ to browse, Esc to close).
 * Tiles fade up in batches as they scroll into view.
 */
export function GalleryGrid({ items }: { items: PublicGalleryItem[] }) {
  const root = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState<number | null>(null);

  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add("(prefers-reduced-motion: no-preference)", () => {
        const tiles = gsap.utils.toArray<HTMLElement>(".gallery-tile[data-reveal]");
        gsap.set(tiles, { autoAlpha: 0, y: 40 });
        // Batch: tiles entering together animate together, staggered.
        ScrollTrigger.batch(tiles, {
          start: "top 92%",
          once: true,
          onEnter: (batch) => gsap.to(batch, { autoAlpha: 1, y: 0, stagger: 0.08, duration: 0.9 }),
        });
      });
      mm.add("(prefers-reduced-motion: reduce)", () => {
        gsap.set(".gallery-tile[data-reveal]", { autoAlpha: 1, y: 0 });
      });
    },
    { scope: root },
  );

  const go = useCallback(
    (delta: number) =>
      setActive((i) => (i === null ? null : (i + delta + items.length) % items.length)),
    [items.length],
  );

  useEffect(() => {
    if (active === null) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "ArrowRight") go(1);
      if (e.key === "ArrowLeft") go(-1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [active, go]);

  if (items.length === 0) {
    return (
      <p className="border border-dashed border-border p-10 text-center text-muted-foreground">
        New photos are on their way.
      </p>
    );
  }

  const current = active !== null ? items[active] : null;

  return (
    <div ref={root} data-reveal-root="">
      <ul className="columns-1 gap-5 sm:columns-2 lg:columns-3">
        {items.map((item, i) => (
          <li
            key={item.id}
            // The first tiles sit above the fold: CSS entrance, so they paint without waiting for JS.
            data-reveal={i < ABOVE_FOLD ? undefined : true}
            style={i < ABOVE_FOLD ? introDelay(120 + i * 60) : undefined}
            className={i < ABOVE_FOLD ? "intro gallery-tile mb-5 break-inside-avoid" : "gallery-tile mb-5 break-inside-avoid"}
          >
            <button
              type="button"
              onClick={() => setActive(i)}
              className="group relative block w-full overflow-hidden bg-card text-left"
              aria-label={`Open photo: ${item.caption ?? item.alt}`}
            >
              <Image
                src={item.imageUrl}
                alt={item.alt}
                width={900}
                height={i % 3 === 0 ? 1200 : i % 3 === 1 ? 900 : 1100}
                sizes="(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw"
                preload={i === 0}
                className="h-auto w-full object-cover transition-transform duration-700 ease-out group-hover:scale-[1.04]"
              />
              <span className="absolute inset-x-0 bottom-0 flex items-end justify-between bg-gradient-to-t from-background/90 to-transparent p-5 pt-14 opacity-0 transition-opacity duration-300 group-hover:opacity-100 group-focus-visible:opacity-100">
                <span className="font-display text-xl">{item.caption}</span>
                {item.barber && <span className="text-xs text-muted-foreground">by {item.barber.user.name}</span>}
              </span>
            </button>
          </li>
        ))}
      </ul>

      <Dialog open={current !== null} onOpenChange={(open) => !open && setActive(null)}>
        <DialogContent className="max-w-[min(92vw,1100px)] border-border bg-background p-0 sm:max-w-[min(92vw,1100px)]">
          {current && (
            <figure>
              <div className="relative h-[72vh] w-full bg-black">
                <Image
                  src={current.imageUrl}
                  alt={current.alt}
                  fill
                  sizes="92vw"
                  className="object-contain"
                />
              </div>
              <figcaption className="flex flex-wrap items-center justify-between gap-4 p-5">
                <div>
                  <DialogTitle className="font-display text-2xl font-normal">{current.caption ?? "Photo"}</DialogTitle>
                  <DialogDescription>
                    {current.alt}
                    {current.barber && (
                      <>
                        {" · "}
                        <Link href={`/barbers/${current.barber.slug}`} className="text-primary hover:underline">
                          {current.barber.user.name}
                        </Link>
                      </>
                    )}
                  </DialogDescription>
                </div>
                <div className="flex items-center gap-2">
                  <span className="mr-2 font-mono text-xs text-muted-foreground">
                    {(active ?? 0) + 1} / {items.length}
                  </span>
                  <Button variant="outline" size="icon" onClick={() => go(-1)} aria-label="Previous photo">
                    <ChevronLeft />
                  </Button>
                  <Button variant="outline" size="icon" onClick={() => go(1)} aria-label="Next photo">
                    <ChevronRight />
                  </Button>
                </div>
              </figcaption>
            </figure>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

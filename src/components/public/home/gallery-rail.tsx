"use client";

import { useRef } from "react";
import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { gsap, useGSAP } from "@/lib/gsap";
import type { PublicGalleryItem } from "@/server/queries/public";

/**
 * Desktop: the section pins and vertical scroll drives the image rail
 * horizontally (containerAnimation pattern, ease "none" for a 1:1 mapping).
 * Each frame's photo counter-drifts for depth. Mobile / reduced motion: the
 * rail is a native, swipeable horizontal scroller.
 */
export function GalleryRail({ items }: { items: PublicGalleryItem[] }) {
  const section = useRef<HTMLElement>(null);
  const rail = useRef<HTMLDivElement>(null);

  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add("(min-width: 1024px) and (prefers-reduced-motion: no-preference)", () => {
        const track = rail.current;
        if (!track) return;
        const distance = () => Math.max(0, track.scrollWidth - window.innerWidth);

        const scrollTween = gsap.to(track, {
          x: () => -distance(),
          ease: "none",
          scrollTrigger: {
            trigger: section.current,
            start: "top top",
            end: () => `+=${distance()}`,
            pin: true,
            scrub: 0.8,
            invalidateOnRefresh: true,
          },
        });

        gsap.utils.toArray<HTMLElement>(".rail-photo", track).forEach((photo) => {
          gsap.fromTo(
            photo,
            { xPercent: -8 },
            {
              xPercent: 8,
              ease: "none",
              scrollTrigger: {
                trigger: photo.parentElement,
                containerAnimation: scrollTween,
                start: "left right",
                end: "right left",
                scrub: true,
              },
            },
          );
        });
      });
    },
    { scope: section },
  );

  if (items.length === 0) return null;

  return (
    <section ref={section} aria-labelledby="gallery-heading" className="relative overflow-hidden py-24 lg:flex lg:h-svh lg:items-center lg:py-0">
      <div
        ref={rail}
        className="flex snap-x snap-mandatory gap-5 overflow-x-auto px-5 pb-4 sm:px-8 lg:snap-none lg:gap-8 lg:overflow-visible lg:pr-[10vw] lg:pb-0 lg:pl-[max(2rem,calc((100vw-80rem)/2+2rem))] [&::-webkit-scrollbar]:hidden"
      >
        <div className="flex w-[78vw] shrink-0 snap-start flex-col justify-center pr-6 sm:w-[24rem] lg:w-[26rem]">
          <p className="eyebrow flex items-center gap-3">
            <span aria-hidden className="inline-block h-px w-8 bg-primary" />
            The work
          </p>
          <h2 id="gallery-heading" className="mt-5 font-display text-5xl leading-[1.02] lg:text-6xl">
            Cut, line
            <br />
            &amp; finish.
          </h2>
          <p className="mt-5 max-w-sm text-muted-foreground">
            Recent work from our chairs — fades, tapers, beards and colour.
          </p>
          <Link
            href="/gallery"
            className="group mt-8 inline-flex items-center gap-2 text-sm tracking-[0.15em] uppercase hover:text-primary"
          >
            Full gallery
            <ArrowUpRight className="size-4 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
          </Link>
        </div>

        {items.map((item, i) => (
          <figure
            key={item.id}
            className={`relative shrink-0 snap-start overflow-hidden bg-card ${
              i % 3 === 1
                ? "h-[56vh] w-[70vw] sm:w-[22rem] lg:h-[52vh] lg:w-[26vw]"
                : "h-[64vh] w-[78vw] sm:w-[26rem] lg:h-[70vh] lg:w-[30vw]"
            } ${i % 3 === 1 ? "self-end" : "self-center"}`}
          >
            <div className="rail-photo absolute inset-y-0 -left-[10%] -right-[10%]">
              <Image
                src={item.imageUrl}
                alt={item.alt}
                fill
                sizes="(min-width: 1024px) 32vw, 80vw"
                className="object-cover"
              />
            </div>
            <figcaption className="absolute inset-x-0 bottom-0 flex items-end justify-between bg-gradient-to-t from-background/90 to-transparent p-5 pt-16">
              <span className="font-display text-xl">{item.caption}</span>
              <span className="font-mono text-xs text-muted-foreground">
                {String(i + 1).padStart(2, "0")}
              </span>
            </figcaption>
          </figure>
        ))}
      </div>
    </section>
  );
}

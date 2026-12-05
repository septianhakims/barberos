import Image from "next/image";
import Link from "next/link";
import { Star } from "lucide-react";
import type { PublicBarber } from "@/server/queries/public";
import { introDelay } from "@/lib/motion";

/**
 * Portrait card: desaturated by default, colour and a slow zoom on hover/focus.
 * `intro` (delay in ms) puts an above-the-fold card on the CSS entrance instead of
 * the scroll reveal, so it paints without waiting for JS; it also preloads the photo.
 */
export function BarberCard({ barber, index, intro }: { barber: PublicBarber; index: number; intro?: number }) {
  const above = intro !== undefined;
  return (
    <Link
      href={`/barbers/${barber.slug}`}
      data-reveal={above ? undefined : true}
      style={above ? introDelay(intro) : undefined}
      className={above ? "intro group block focus-visible:outline-offset-4" : "group block focus-visible:outline-offset-4"}
      aria-label={`${barber.name}, ${barber.title}`}
    >
      <div className="relative aspect-[3/4] overflow-hidden bg-card">
        {barber.photoUrl ? (
          <Image
            src={barber.photoUrl}
            alt={`Portrait of ${barber.name}`}
            fill
            preload={above && index === 0}
            sizes="(min-width: 1024px) 25vw, (min-width: 640px) 50vw, 100vw"
            className="object-cover grayscale transition-[filter,transform] duration-700 ease-out group-hover:scale-105 group-hover:grayscale-0 group-focus-visible:grayscale-0"
          />
        ) : (
          <div className="grid size-full place-items-center font-display text-6xl text-muted-foreground">
            {barber.name[0]}
          </div>
        )}
        <div aria-hidden className="absolute inset-0 bg-gradient-to-t from-background via-background/10 to-transparent" />
        <span className="absolute top-4 left-4 font-mono text-xs text-foreground/70">
          {String(index + 1).padStart(2, "0")}
        </span>
        {barber.rating.count > 0 && (
          <span className="absolute top-4 right-4 inline-flex items-center gap-1 bg-background/70 px-2 py-1 text-xs backdrop-blur">
            <Star className="size-3 fill-primary text-primary" aria-hidden />
            {barber.rating.average.toFixed(1)}
          </span>
        )}
        <div className="absolute inset-x-0 bottom-0 p-5">
          <p className="text-[0.65rem] tracking-[0.3em] text-primary uppercase">{barber.title}</p>
          <p className="mt-1 font-display text-2xl text-foreground">{barber.name}</p>
          <p className="mt-2 line-clamp-1 text-sm text-muted-foreground">{barber.specialties.join(" · ")}</p>
        </div>
      </div>
    </Link>
  );
}

import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { Reveal } from "@/components/motion/reveal";
import { introDelay } from "@/lib/motion";
import { Button } from "@/components/ui/button";
import { ReviewCard, Stars } from "@/components/public/review-card";
import { InstagramIcon } from "@/components/public/icons";
import { BOOKING_HREF } from "@/components/public/nav-links";
import { formatDuration, formatRupiah } from "@/lib/format";
import { WEEKDAYS, instagramHref, mondayFirst } from "@/lib/hours";
import { minuteToHHmm } from "@/lib/time";
import { db } from "@/server/db";
import { getPublicBarberBySlug } from "@/server/queries/public";

export const revalidate = 300;

export async function generateStaticParams() {
  const barbers = await db.barber.findMany({ where: { isActive: true }, select: { slug: true } });
  return barbers.map((b) => ({ slug: b.slug }));
}

export async function generateMetadata({ params }: PageProps<"/barbers/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const barber = await getPublicBarberBySlug(slug);
  if (!barber) return { title: "Barber not found" };
  return {
    title: `${barber.name} — ${barber.title}`,
    description: barber.bio ?? `Book ${barber.name} at BARBEROS.`,
    openGraph: barber.photoUrl ? { images: [{ url: barber.photoUrl }] } : undefined,
  };
}

export default async function BarberPage({ params }: PageProps<"/barbers/[slug]">) {
  const { slug } = await params;
  const barber = await getPublicBarberBySlug(slug);
  if (!barber) notFound();

  const firstName = barber.name.split(" ")[0];
  const bookHref = `${BOOKING_HREF}?barber=${encodeURIComponent(barber.slug)}`;

  return (
    <>
      <section className="grain relative overflow-hidden border-b border-border">
        {/* Above the fold: CSS entrance, so the name (LCP) paints without waiting for JS. */}
        <div
          className="mx-auto grid max-w-7xl gap-12 px-5 pt-32 pb-16 sm:px-8 lg:grid-cols-12 lg:items-end lg:pt-40 lg:pb-24"
        >
          <div className="lg:col-span-7">
            <Link
              style={introDelay(0)}
              href="/barbers"
              className="intro inline-flex items-center gap-2 text-sm text-muted-foreground transition-colors hover:text-foreground"
            >
              <ArrowLeft className="size-4" /> All barbers
            </Link>
            <p style={introDelay(50)} className="intro eyebrow mt-10 text-primary!">
              {barber.title}
              {barber.yearsExperience ? ` · ${barber.yearsExperience} years` : ""}
            </p>
            <h1 style={introDelay(100)} className="intro mt-4 font-display text-6xl leading-[0.95] sm:text-8xl">
              {barber.name}
            </h1>
            {barber.rating.count > 0 && (
              <p style={introDelay(150)} className="intro mt-6 flex items-center gap-3 text-sm text-muted-foreground">
                <Stars rating={barber.rating.average} />
                {barber.rating.average.toFixed(1)} · {barber.rating.count} reviews
              </p>
            )}
            {barber.bio && (
              <p style={introDelay(200)} className="intro mt-8 max-w-xl text-lg leading-relaxed text-foreground/85">
                {barber.bio}
              </p>
            )}
            {barber.specialties.length > 0 && (
              <ul style={introDelay(250)} className="intro mt-8 flex flex-wrap gap-2">
                {barber.specialties.map((s) => (
                  <li key={s} className="border border-border px-3 py-1.5 text-xs tracking-wider text-muted-foreground uppercase">
                    {s}
                  </li>
                ))}
              </ul>
            )}
            <div style={introDelay(300)} className="intro mt-10 flex flex-wrap gap-3">
              <Button asChild size="lg" className="group h-13 px-8">
                <Link href={bookHref}>
                  Book with {firstName}
                  <ArrowRight className="transition-transform group-hover:translate-x-1" />
                </Link>
              </Button>
              {barber.instagram && (
                <Button asChild size="lg" variant="outline" className="h-13">
                  <a href={instagramHref(barber.instagram)} target="_blank" rel="noopener noreferrer">
                    <InstagramIcon className="size-4" /> {barber.instagram}
                  </a>
                </Button>
              )}
            </div>
          </div>
          <div style={introDelay(350)} className="intro relative aspect-[4/5] overflow-hidden bg-card lg:col-span-5">
            {barber.photoUrl && (
              <Image
                src={barber.photoUrl}
                alt={`Portrait of ${barber.name}`}
                fill
                preload
                sizes="(min-width: 1024px) 40vw, 100vw"
                className="object-cover grayscale-[30%]"
              />
            )}
          </div>
        </div>
      </section>

      <Reveal mode="batch" className="mx-auto grid max-w-7xl gap-16 px-5 py-20 sm:px-8 lg:grid-cols-12 lg:py-28">
        <section aria-labelledby="barber-services" className="lg:col-span-7">
          <h2 id="barber-services" data-reveal className="font-display text-3xl">
            Services by {firstName}
          </h2>
          {barber.services.length > 0 ? (
            <ul className="mt-6 divide-y divide-border border-y border-border">
              {barber.services.map((s) => (
                <li key={s.id} data-reveal className="flex items-baseline justify-between gap-4 py-4">
                  <span>
                    <span className="text-foreground">{s.name}</span>
                    <span className="ml-3 font-mono text-xs text-muted-foreground">
                      {formatDuration(s.durationMinutes)}
                    </span>
                  </span>
                  <span className="font-display text-lg tabular-nums">{formatRupiah(s.price)}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-6 text-muted-foreground">Service list coming soon.</p>
          )}
        </section>

        <section aria-labelledby="barber-hours" className="lg:col-span-4 lg:col-start-9">
          <h2 id="barber-hours" data-reveal className="font-display text-3xl">
            In the shop
          </h2>
          <dl data-reveal className="mt-6 divide-y divide-border border-y border-border">
            {mondayFirst(
              [0, 1, 2, 3, 4, 5, 6].map((d) => {
                const s = barber.schedules.find((x) => x.dayOfWeek === d);
                return { dayOfWeek: d, schedule: s };
              }),
            ).map(({ dayOfWeek, schedule }) => (
              <div key={dayOfWeek} className="flex justify-between py-3 text-sm">
                <dt className="text-foreground/80">{WEEKDAYS[dayOfWeek]}</dt>
                <dd className="font-mono text-xs text-muted-foreground tabular-nums">
                  {schedule ? `${minuteToHHmm(schedule.startMinute)} – ${minuteToHHmm(schedule.endMinute)}` : "Day off"}
                </dd>
              </div>
            ))}
          </dl>
          <p data-reveal className="mt-4 text-xs text-muted-foreground">
            Live availability is shown when you book.
          </p>
        </section>
      </Reveal>

      {barber.gallery.length > 0 && (
        <section aria-labelledby="barber-work" className="border-t border-border">
          <Reveal mode="batch" className="mx-auto max-w-7xl px-5 py-20 sm:px-8 lg:py-28">
            <h2 id="barber-work" data-reveal className="font-display text-3xl">
              Recent work
            </h2>
            <div className="mt-8 grid grid-cols-2 gap-4 md:grid-cols-3">
              {barber.gallery.map((g) => (
                <figure key={g.id} data-reveal className="relative aspect-square overflow-hidden bg-card">
                  <Image src={g.imageUrl} alt={g.alt} fill sizes="(min-width: 768px) 33vw, 50vw" className="object-cover" />
                </figure>
              ))}
            </div>
          </Reveal>
        </section>
      )}

      {barber.reviews.length > 0 && (
        <section aria-labelledby="barber-reviews" className="border-t border-border bg-card/30">
          <Reveal mode="batch" className="mx-auto max-w-7xl px-5 py-20 sm:px-8 lg:py-28">
            <h2 id="barber-reviews" data-reveal className="font-display text-3xl">
              What clients say about {firstName}
            </h2>
            <div className="mt-8 grid gap-6 md:grid-cols-3">
              {barber.reviews.slice(0, 3).map((r) => (
                <ReviewCard key={r.id} review={r} />
              ))}
            </div>
          </Reveal>
        </section>
      )}
    </>
  );
}

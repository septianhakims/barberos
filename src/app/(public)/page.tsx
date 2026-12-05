import { Hero } from "@/components/public/home/hero";
import { GalleryRail } from "@/components/public/home/gallery-rail";
import { SectionHeading } from "@/components/public/section-heading";
import { ServiceMenu } from "@/components/public/service-menu";
import { BarberCard } from "@/components/public/barber-card";
import { ReviewCard, Stars } from "@/components/public/review-card";
import { VisitSection } from "@/components/public/visit-section";
import { CtaBand } from "@/components/public/cta-band";
import { Reveal } from "@/components/motion/reveal";
import { Marquee } from "@/components/motion/marquee";
import { ScrollWords } from "@/components/motion/scroll-words";
import { Parallax } from "@/components/motion/parallax";
import { LocalBusinessJsonLd } from "@/components/public/json-ld";
import Image from "next/image";
import {
  getBusinessSettings,
  getGallery,
  getOperatingHours,
  getPublicBarbers,
  getPublishedReviews,
  getServiceMenu,
  getShopStats,
} from "@/server/queries/public";

/** Re-generate the landing page at most every 5 minutes (admin edits revalidate sooner). */
export const revalidate = 300;

const HERO_FALLBACK =
  "https://images.unsplash.com/photo-1503951914875-452162b0f3f1?auto=format&fit=crop&w=1400&q=75";

const STEPS = [
  {
    n: "01",
    title: "Choose your service",
    body: "From a quick clean-up to the full premium ritual. Every price and duration is upfront.",
  },
  {
    n: "02",
    title: "Pick your barber & time",
    body: "See real availability for each barber. Book the slot that fits — no calls, no waiting.",
  },
  {
    n: "03",
    title: "Take a seat",
    body: "Arrive, check in, relax. Pay at the shop with cash or QRIS when you're done.",
  },
];

export default async function HomePage() {
  const [settings, hours, menu, barbers, reviews, gallery, stats] = await Promise.all([
    getBusinessSettings(),
    getOperatingHours(),
    getServiceMenu(),
    getPublicBarbers(),
    getPublishedReviews({ take: 3 }),
    getGallery(8),
    getShopStats(),
  ]);

  const heroImage = gallery[0]?.imageUrl ?? HERO_FALLBACK;
  const marqueeItems = menu.flatMap((g) => g.services.map((s) => s.name));
  const featuredMenu = menu.map((g) => ({ ...g, services: g.services.slice(0, 3) }));
  const interiorImage = gallery[1]?.imageUrl ?? HERO_FALLBACK;

  return (
    <>
      <LocalBusinessJsonLd settings={settings} hours={hours} stats={stats} />

      <Hero imageUrl={heroImage} address={settings.address} hours={hours} stats={stats} />

      {marqueeItems.length > 0 && (
        <div className="border-y border-border py-6">
          <Marquee
            items={marqueeItems}
            className="font-display text-3xl text-foreground/80 italic sm:text-4xl"
          />
        </div>
      )}

      {/* Manifesto */}
      <section aria-label="About BARBEROS" className="mx-auto max-w-7xl px-5 py-28 sm:px-8 lg:py-40">
        <div className="grid gap-14 lg:grid-cols-12 lg:items-center">
          <div className="lg:col-span-7">
            <p className="eyebrow flex items-center gap-3">
              <span aria-hidden className="inline-block h-px w-8 bg-primary" />
              The house
            </p>
            <ScrollWords
              text="We believe a great haircut is equal parts craft and calm. No rush, no guesswork — just skilled hands, honest advice and the time it takes to get it right."
              className="mt-8 font-display text-3xl leading-[1.25] text-foreground sm:text-4xl lg:text-[2.75rem]"
            />
          </div>
          <Parallax className="aspect-[4/5] bg-card lg:col-span-4 lg:col-start-9" amount={16}>
            <Image
              src={interiorImage}
              alt="Inside the BARBEROS shop"
              fill
              sizes="(min-width: 1024px) 30vw, 100vw"
              className="object-cover grayscale-[40%]"
            />
          </Parallax>
        </div>
      </section>

      {/* Services */}
      <section id="services" aria-labelledby="services-heading" className="border-t border-border">
        <Reveal mode="batch" className="mx-auto max-w-7xl px-5 py-24 sm:px-8 lg:py-32">
          <SectionHeading
            eyebrow="Services & prices"
            title={<span id="services-heading">The menu</span>}
            description="Honest prices, set durations. Every service includes a consultation and a finish with premium product."
            link={{ href: "/services", label: "Full menu" }}
          />
          <ServiceMenu groups={featuredMenu} className="mt-16" />
        </Reveal>
      </section>

      {/* Barbers */}
      <section aria-labelledby="barbers-heading" className="border-t border-border bg-card/30">
        <Reveal mode="batch" className="mx-auto max-w-7xl px-5 py-24 sm:px-8 lg:py-32">
          <SectionHeading
            eyebrow="The barbers"
            title={<span id="barbers-heading">Hands you can trust</span>}
            description="Each barber has a craft they're known for. Book a favourite, or let us match you with whoever's free."
            link={{ href: "/barbers", label: "Meet the team" }}
          />
          {barbers.length > 0 ? (
            <div className="mt-16 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
              {barbers.map((barber, i) => (
                <BarberCard key={barber.id} barber={barber} index={i} />
              ))}
            </div>
          ) : (
            <p className="mt-16 text-muted-foreground">Our team will be introduced here soon.</p>
          )}
        </Reveal>
      </section>

      {/* How it works */}
      <section aria-labelledby="steps-heading" className="border-t border-border">
        <Reveal mode="batch" className="mx-auto max-w-7xl px-5 py-24 sm:px-8 lg:py-32">
          <SectionHeading
            eyebrow="Booking"
            title={<span id="steps-heading">Three steps to the chair</span>}
            align="center"
          />
          <ol className="mt-16 grid gap-px overflow-hidden border border-border bg-border md:grid-cols-3">
            {STEPS.map((step) => (
              <li key={step.n} data-reveal className="bg-background p-8 lg:p-10">
                <span className="font-display text-6xl text-primary/80">{step.n}</span>
                <h3 className="mt-8 font-display text-2xl">{step.title}</h3>
                <p className="mt-3 leading-relaxed text-muted-foreground">{step.body}</p>
              </li>
            ))}
          </ol>
        </Reveal>
      </section>

      <div className="border-t border-border">
        <GalleryRail items={gallery} />
      </div>

      {/* Reviews */}
      {reviews.length > 0 && (
        <section aria-labelledby="reviews-heading" className="border-t border-border bg-card/30">
          <Reveal mode="batch" className="mx-auto max-w-7xl px-5 py-24 sm:px-8 lg:py-32">
            <SectionHeading
              eyebrow="Reviews"
              title={<span id="reviews-heading">Said in the chair</span>}
              description={
                stats.reviewCount > 0 ? (
                  <span className="inline-flex flex-wrap items-center gap-3">
                    <Stars rating={stats.averageRating} />
                    <span>
                      {stats.averageRating.toFixed(1)} average from {stats.reviewCount.toLocaleString("id-ID")}{" "}
                      verified reviews
                    </span>
                  </span>
                ) : undefined
              }
            />
            <div className="mt-16 grid gap-6 md:grid-cols-3">
              {reviews.map((review) => (
                <ReviewCard key={review.id} review={review} />
              ))}
            </div>
          </Reveal>
        </section>
      )}

      <VisitSection settings={settings} hours={hours} />
      <CtaBand />
    </>
  );
}

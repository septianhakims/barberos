import type { Metadata } from "next";
import Image from "next/image";
import { PageHeader } from "@/components/public/page-header";
import { VisitSection } from "@/components/public/visit-section";
import { CtaBand } from "@/components/public/cta-band";
import { Reveal } from "@/components/motion/reveal";
import { Parallax } from "@/components/motion/parallax";
import { ScrollWords } from "@/components/motion/scroll-words";
import {
  getBusinessSettings,
  getGallery,
  getOperatingHours,
  getShopStats,
} from "@/server/queries/public";

export const revalidate = 300;

export const metadata: Metadata = {
  title: "About",
  description:
    "BARBEROS is a premium barbershop in Jakarta built on craft, calm and consistency. Our story, our standards and where to find us.",
};

const VALUES = [
  {
    title: "Craft first",
    body: "Clippers, scissors and straight razors in trained hands. We take the time a good cut needs and never rush the finish.",
  },
  {
    title: "Your time matters",
    body: "Online booking with real availability means no waiting around. If you book 14:00, you sit at 14:00.",
  },
  {
    title: "Honest advice",
    body: "We'll tell you what suits your hair, your face and your routine — even if it's simpler than you expected.",
  },
  {
    title: "Clean & calm",
    body: "Sterilised tools, fresh towels for every client and a shop designed for an unhurried hour.",
  },
];

export default async function AboutPage() {
  const [settings, hours, stats, gallery] = await Promise.all([
    getBusinessSettings(),
    getOperatingHours(),
    getShopStats(),
    getGallery(3),
  ]);

  const numbers = [
    { label: "Cuts completed", value: stats.completedCuts.toLocaleString("id-ID") },
    { label: "Average rating", value: stats.averageRating > 0 ? stats.averageRating.toFixed(1) : "—" },
    { label: "Barbers", value: String(stats.barberCount) },
    { label: "Years at the chair (lead)", value: stats.topExperienceYears ? `${stats.topExperienceYears}+` : "—" },
  ];

  return (
    <>
      <PageHeader
        eyebrow="About"
        title={
          <>
            Craft, calm <br className="hidden sm:block" />
            &amp; <em className="text-primary">consistency</em>
          </>
        }
        description={`${settings.shopName} is a barbershop for people who care about the details — and about their time.`}
      />

      <section className="mx-auto grid max-w-7xl gap-14 px-5 py-24 sm:px-8 lg:grid-cols-12 lg:items-center lg:py-32">
        <div className="lg:col-span-6">
          <ScrollWords
            text="We started BARBEROS with a simple idea: a barbershop should feel like a ritual, not an errand. The right cut, done properly, by someone who knows your name."
            className="font-display text-3xl leading-[1.25] sm:text-4xl"
          />
        </div>
        <div className="grid grid-cols-2 gap-4 lg:col-span-5 lg:col-start-8">
          {gallery.slice(0, 2).map((g, i) => (
            <Parallax key={g.id} amount={14} className={`aspect-[3/4] bg-card ${i === 1 ? "mt-16" : ""}`}>
              <Image src={g.imageUrl} alt={g.alt} fill sizes="(min-width: 1024px) 20vw, 50vw" className="object-cover grayscale-[30%]" />
            </Parallax>
          ))}
        </div>
      </section>

      <section aria-label="BARBEROS in numbers" className="border-y border-border bg-card/30">
        <Reveal
          mode="batch"
          as="dl"
          className="mx-auto grid max-w-7xl grid-cols-2 gap-px bg-border lg:grid-cols-4"
        >
          {numbers.map((n) => (
            <div key={n.label} data-reveal className="bg-background px-6 py-12 sm:px-8">
              <dt className="eyebrow">{n.label}</dt>
              <dd className="mt-4 font-display text-5xl tabular-nums lg:text-6xl">{n.value}</dd>
            </div>
          ))}
        </Reveal>
      </section>

      <section aria-labelledby="values-heading" className="mx-auto max-w-7xl px-5 py-24 sm:px-8 lg:py-32">
        <Reveal mode="batch">
          <p data-reveal className="eyebrow flex items-center gap-3">
            <span aria-hidden className="inline-block h-px w-8 bg-primary" />
            Our standards
          </p>
          <h2 id="values-heading" data-reveal className="mt-5 font-display text-5xl lg:text-6xl">
            What you can count on
          </h2>
          <ol className="mt-14 grid gap-x-16 gap-y-12 md:grid-cols-2">
            {VALUES.map((v, i) => (
              <li key={v.title} data-reveal className="border-t border-border pt-6">
                <span className="font-mono text-xs text-primary">{String(i + 1).padStart(2, "0")}</span>
                <h3 className="mt-3 font-display text-3xl">{v.title}</h3>
                <p className="mt-3 max-w-md leading-relaxed text-muted-foreground">{v.body}</p>
              </li>
            ))}
          </ol>
        </Reveal>
      </section>

      <VisitSection settings={settings} hours={hours} />
      <CtaBand />
    </>
  );
}

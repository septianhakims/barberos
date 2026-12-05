import type { Metadata } from "next";
import { PageHeader } from "@/components/public/page-header";
import { BarberCard } from "@/components/public/barber-card";
import { CtaBand } from "@/components/public/cta-band";
import { Reveal } from "@/components/motion/reveal";
import { getPublicBarbers } from "@/server/queries/public";

export const revalidate = 300;

export const metadata: Metadata = {
  title: "Our Barbers",
  description: "Meet the BARBEROS team — master barbers specialising in fades, classic cuts, shaves and colour.",
};

export default async function BarbersPage() {
  const barbers = await getPublicBarbers();

  return (
    <>
      <PageHeader
        eyebrow="The team"
        title={
          <>
            Hands you can <em className="text-primary">trust</em>
          </>
        }
        description="Every barber at BARBEROS has a speciality. Read their stories, see their work and book the chair that suits you."
      />
      <Reveal mode="batch" className="mx-auto max-w-7xl px-5 py-20 sm:px-8 lg:py-28">
        {barbers.length > 0 ? (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {barbers.map((barber, i) => (
              <BarberCard key={barber.id} barber={barber} index={i} intro={i < 4 ? 120 + i * 60 : undefined} />
            ))}
          </div>
        ) : (
          <p className="border border-dashed border-border p-10 text-center text-muted-foreground">
            Our team will be introduced here soon.
          </p>
        )}
      </Reveal>
      <CtaBand />
    </>
  );
}

import type { Metadata } from "next";
import { PageHeader } from "@/components/public/page-header";
import { ServiceMenu } from "@/components/public/service-menu";
import { CtaBand } from "@/components/public/cta-band";
import { Reveal } from "@/components/motion/reveal";
import { getServiceMenu } from "@/server/queries/public";

export const revalidate = 300;

export const metadata: Metadata = {
  title: "Services & Prices",
  description:
    "Haircuts, hot-towel shaves, beard work and colour at BARBEROS Jakarta. Transparent prices and durations — book online.",
};

export default async function ServicesPage() {
  const menu = await getServiceMenu();

  return (
    <>
      <PageHeader
        eyebrow="Services & prices"
        title={
          <>
            The <em className="text-primary">menu</em>
          </>
        }
        description="Every service starts with a consultation and finishes with premium product. Prices are fixed, durations are honest — what you book is what you get."
      />
      <Reveal mode="batch" className="mx-auto max-w-7xl px-5 py-20 sm:px-8 lg:py-28">
        <ServiceMenu groups={menu} />
        <p data-reveal className="mt-16 max-w-2xl text-sm text-muted-foreground">
          Combine services in one booking — durations add up automatically. Prices in Indonesian
          Rupiah. Payment at the shop by cash or QRIS.
        </p>
      </Reveal>
      <CtaBand title="Know what you want?" />
    </>
  );
}

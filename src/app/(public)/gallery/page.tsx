import type { Metadata } from "next";
import { PageHeader } from "@/components/public/page-header";
import { GalleryGrid } from "@/components/public/gallery-grid";
import { CtaBand } from "@/components/public/cta-band";
import { getGallery } from "@/server/queries/public";

export const revalidate = 300;

export const metadata: Metadata = {
  title: "Gallery",
  description: "Recent fades, tapers, beard work and colour from the BARBEROS chairs.",
};

export default async function GalleryPage() {
  const items = await getGallery();

  return (
    <>
      <PageHeader
        eyebrow="Gallery"
        title={
          <>
            Cut, line <em className="text-primary">&amp;</em> finish
          </>
        }
        description="Recent work from our barbers. Tap any photo to see it larger — then book the look."
      />
      <section className="mx-auto max-w-7xl px-5 py-20 sm:px-8 lg:py-28">
        <GalleryGrid items={items} />
      </section>
      <CtaBand title="Seen something you like?" />
    </>
  );
}

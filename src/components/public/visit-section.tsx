import { MapPin, MessageCircle, Phone, ArrowUpRight } from "lucide-react";
import type { BusinessSettingsView } from "@/server/queries/public";
import {
  WEEKDAYS,
  formatHoursRange,
  mondayFirst,
  telHref,
  whatsappHref,
  type OpeningHoursRow,
} from "@/lib/hours";
import { Reveal } from "@/components/motion/reveal";
import { Button } from "@/components/ui/button";
import { OpenStatus } from "./open-status";

/** Location, contact details and opening hours (PRD LP-006). */
export function VisitSection({
  settings,
  hours,
}: {
  settings: BusinessSettingsView;
  hours: OpeningHoursRow[];
}) {
  return (
    <section id="visit" aria-labelledby="visit-heading" className="border-t border-border">
      <Reveal className="mx-auto grid max-w-7xl gap-14 px-5 py-24 sm:px-8 lg:grid-cols-12 lg:py-32">
        <div className="lg:col-span-6">
          <p data-reveal className="eyebrow flex items-center gap-3">
            <span aria-hidden className="inline-block h-px w-8 bg-primary" />
            Visit us
          </p>
          <h2 id="visit-heading" data-reveal className="mt-5 font-display text-5xl leading-[1.02] lg:text-6xl">
            {settings.address ?? "Find the chair"}
          </h2>
          {settings.city && (
            <p data-reveal className="mt-3 text-lg text-muted-foreground">
              {settings.city}
            </p>
          )}
          <div data-reveal className="mt-8">
            <OpenStatus hours={hours} className="text-sm" />
          </div>
          <div data-reveal className="mt-10 flex flex-wrap gap-3">
            {settings.mapsUrl && (
              <Button asChild size="lg" variant="outline">
                <a href={settings.mapsUrl} target="_blank" rel="noopener noreferrer">
                  <MapPin /> Get directions <ArrowUpRight className="opacity-60" />
                </a>
              </Button>
            )}
            {settings.whatsapp && (
              <Button asChild size="lg" variant="outline">
                <a
                  href={whatsappHref(settings.whatsapp, "Halo BARBEROS, saya mau bertanya.")}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  <MessageCircle /> WhatsApp
                </a>
              </Button>
            )}
            {settings.phone && (
              <Button asChild size="lg" variant="ghost">
                <a href={telHref(settings.phone)}>
                  <Phone /> {settings.phone}
                </a>
              </Button>
            )}
          </div>
        </div>

        <div className="lg:col-span-5 lg:col-start-8">
          <p data-reveal className="eyebrow">
            Opening hours
          </p>
          <dl data-reveal className="mt-6 divide-y divide-border border-y border-border">
            {mondayFirst(hours).map((row) => (
              <div key={row.dayOfWeek} className="flex items-baseline justify-between py-4">
                <dt className="font-display text-xl">{WEEKDAYS[row.dayOfWeek]}</dt>
                <dd className="font-mono text-sm text-muted-foreground tabular-nums">{formatHoursRange(row)}</dd>
              </div>
            ))}
          </dl>
          <p data-reveal className="mt-6 text-sm text-muted-foreground">
            Walk-ins welcome when a chair is free. Booking guarantees your time.
          </p>
        </div>
      </Reveal>
    </section>
  );
}

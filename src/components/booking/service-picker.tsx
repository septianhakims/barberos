"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { bookingLimits } from "@/config/site";
import { formatDuration, formatRupiah } from "@/lib/format";
import { bookingHref } from "@/lib/validation/booking";
import { cn } from "@/lib/utils";

type PickerService = {
  id: string;
  slug: string;
  name: string;
  description: string | null;
  durationMinutes: number;
  price: number;
  isFeatured: boolean;
};

type PickerGroup = { id: string; name: string; slug: string; services: PickerService[] };

type Props = {
  groups: PickerGroup[];
  initialSelected: string[];
  /** Barber chosen before services (e.g. from a barber profile): limits the menu and skips the barber step. */
  barber: { slug: string; name: string; serviceSlugs: string[] } | null;
  /** "any" when Any Available Barber was already chosen. */
  barberChoice: string | null;
};

/** BK-001: choose one or more services. Selection lives in the URL of the next step. */
export function ServicePicker({ groups, initialSelected, barber, barberChoice }: Props) {
  const offered = useMemo(() => (barber ? new Set(barber.serviceSlugs) : null), [barber]);
  const [selected, setSelected] = useState<string[]>(() =>
    initialSelected.filter((slug) => !offered || offered.has(slug)),
  );

  const all = useMemo(() => groups.flatMap((g) => g.services), [groups]);
  const chosen = all.filter((s) => selected.includes(s.slug));
  const totalDuration = chosen.reduce((sum, s) => sum + s.durationMinutes, 0);
  const totalPrice = chosen.reduce((sum, s) => sum + s.price, 0);

  const tooMany = selected.length > bookingLimits.maxServicesPerBooking;
  const tooLong = totalDuration > bookingLimits.maxBookingMinutes;
  const blocked = selected.length === 0 || tooMany || tooLong;

  const toggle = (slug: string, on: boolean) =>
    setSelected((prev) => (on ? [...prev, slug] : prev.filter((s) => s !== slug)));

  const orderedSlugs = all.filter((s) => selected.includes(s.slug)).map((s) => s.slug);
  const nextHref = barber
    ? bookingHref("schedule", { services: orderedSlugs, barber: barber.slug })
    : barberChoice
      ? bookingHref("schedule", { services: orderedSlugs, barber: barberChoice })
      : bookingHref("barber", { services: orderedSlugs });

  return (
    <div className="pb-32">
      <div className="space-y-12">
        {groups.map((group) => (
          <section key={group.id} aria-labelledby={`pick-${group.slug}`}>
            <h2 id={`pick-${group.slug}`} className="border-b border-border pb-3 font-display text-2xl">
              {group.name}
            </h2>
            <ul className="mt-3 grid gap-3 md:grid-cols-2">
              {group.services.map((service) => {
                const unavailable = offered ? !offered.has(service.slug) : false;
                const checked = selected.includes(service.slug);
                const id = `svc-${service.slug}`;
                return (
                  <li key={service.id}>
                    <label
                      htmlFor={id}
                      className={cn(
                        "flex h-full cursor-pointer gap-4 border p-5 transition-colors",
                        checked ? "border-primary bg-primary/[0.06]" : "border-border hover:border-primary/40",
                        unavailable && "cursor-not-allowed opacity-45 hover:border-border",
                      )}
                    >
                      <Checkbox
                        id={id}
                        checked={checked}
                        disabled={unavailable}
                        onCheckedChange={(v) => toggle(service.slug, v === true)}
                        className="mt-1"
                      />
                      <span className="min-w-0 flex-1">
                        <span className="flex items-baseline justify-between gap-3">
                          <span className="text-lg text-foreground">
                            {service.name}
                            {service.isFeatured && (
                              <span className="ml-2 align-middle text-[0.6rem] tracking-[0.25em] text-primary uppercase">
                                Signature
                              </span>
                            )}
                          </span>
                          <span className="shrink-0 font-display text-lg tabular-nums">{formatRupiah(service.price)}</span>
                        </span>
                        <span className="mt-1 block font-mono text-xs text-muted-foreground">
                          {formatDuration(service.durationMinutes)}
                        </span>
                        {service.description && (
                          <span className="mt-2 block text-sm leading-relaxed text-muted-foreground">
                            {service.description}
                          </span>
                        )}
                        {unavailable && barber && (
                          <span className="mt-2 block text-xs text-muted-foreground">Not offered by {barber.name}</span>
                        )}
                      </span>
                    </label>
                  </li>
                );
              })}
            </ul>
          </section>
        ))}
      </div>

      <div className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-background/92 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-5 py-4 sm:px-8">
          <div aria-live="polite" className="text-sm">
            {selected.length === 0 ? (
              <span className="text-muted-foreground">Select at least one service</span>
            ) : (
              <>
                <span className="text-foreground">
                  {selected.length} service{selected.length > 1 ? "s" : ""} · {formatDuration(totalDuration)}
                </span>
                <span className="ml-3 font-display text-xl tabular-nums">{formatRupiah(totalPrice)}</span>
                {(tooMany || tooLong) && (
                  <span className="block text-xs text-destructive">
                    {tooMany
                      ? `Choose up to ${bookingLimits.maxServicesPerBooking} services.`
                      : `Online bookings can be up to ${formatDuration(bookingLimits.maxBookingMinutes)}.`}
                  </span>
                )}
              </>
            )}
          </div>
          {blocked ? (
            <Button size="lg" disabled>
              Continue <ArrowRight />
            </Button>
          ) : (
            <Button asChild size="lg">
              <Link href={nextHref}>
                Continue <ArrowRight />
              </Link>
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}

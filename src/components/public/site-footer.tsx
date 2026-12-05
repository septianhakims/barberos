import Link from "next/link";
import { MapPin, MessageCircle, Phone, Mail } from "lucide-react";
import { InstagramIcon } from "./icons";
import type { BusinessSettingsView } from "@/server/queries/public";
import {
  WEEKDAYS,
  formatHoursRange,
  instagramHref,
  mondayFirst,
  telHref,
  whatsappHref,
  type OpeningHoursRow,
} from "@/lib/hours";
import { Logo } from "./logo";
import { BOOKING_HREF, publicNav } from "./nav-links";

type SiteFooterProps = {
  settings: BusinessSettingsView;
  hours: OpeningHoursRow[];
};

export function SiteFooter({ settings, hours }: SiteFooterProps) {
  const year = new Date().getFullYear();

  return (
    <footer className="border-t border-border bg-card/40">
      <div className="mx-auto grid max-w-7xl gap-12 px-5 py-16 sm:px-8 md:grid-cols-12">
        <div className="md:col-span-4">
          <Logo />
          <p className="mt-5 max-w-xs text-sm leading-relaxed text-muted-foreground">
            {settings.tagline ?? "The craft of the cut."} Precision haircuts and traditional shaves in
            the heart of {settings.city ?? "Jakarta"}.
          </p>
          <div className="mt-6 flex gap-3">
            {settings.instagram && (
              <a
                href={instagramHref(settings.instagram)}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={`Instagram ${settings.instagram}`}
                className="grid size-10 place-items-center border border-border text-muted-foreground transition-colors hover:border-primary hover:text-primary"
              >
                <InstagramIcon className="size-4" />
              </a>
            )}
            {settings.whatsapp && (
              <a
                href={whatsappHref(settings.whatsapp)}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="WhatsApp"
                className="grid size-10 place-items-center border border-border text-muted-foreground transition-colors hover:border-primary hover:text-primary"
              >
                <MessageCircle className="size-4" />
              </a>
            )}
          </div>
        </div>

        <nav aria-label="Footer" className="md:col-span-2">
          <p className="eyebrow">Explore</p>
          <ul className="mt-5 space-y-3 text-sm">
            {publicNav.map((item) => (
              <li key={item.href}>
                <Link href={item.href} className="text-foreground/80 transition-colors hover:text-primary">
                  {item.label}
                </Link>
              </li>
            ))}
            <li>
              <Link href={BOOKING_HREF} className="text-foreground/80 transition-colors hover:text-primary">
                Book online
              </Link>
            </li>
          </ul>
        </nav>

        <div className="md:col-span-3">
          <p className="eyebrow">Visit</p>
          <ul className="mt-5 space-y-3 text-sm text-foreground/80">
            {settings.address && (
              <li className="flex gap-3">
                <MapPin className="mt-0.5 size-4 shrink-0 text-primary" />
                {settings.mapsUrl ? (
                  <a href={settings.mapsUrl} target="_blank" rel="noopener noreferrer" className="hover:text-primary">
                    {settings.address}
                    {settings.city ? `, ${settings.city}` : ""}
                  </a>
                ) : (
                  <span>
                    {settings.address}
                    {settings.city ? `, ${settings.city}` : ""}
                  </span>
                )}
              </li>
            )}
            {settings.phone && (
              <li className="flex gap-3">
                <Phone className="mt-0.5 size-4 shrink-0 text-primary" />
                <a href={telHref(settings.phone)} className="hover:text-primary">
                  {settings.phone}
                </a>
              </li>
            )}
            {settings.email && (
              <li className="flex gap-3">
                <Mail className="mt-0.5 size-4 shrink-0 text-primary" />
                <a href={`mailto:${settings.email}`} className="hover:text-primary">
                  {settings.email}
                </a>
              </li>
            )}
          </ul>
        </div>

        <div className="md:col-span-3">
          <p className="eyebrow">Hours</p>
          <dl className="mt-5 space-y-2 text-sm">
            {mondayFirst(hours).map((row) => (
              <div key={row.dayOfWeek} className="flex justify-between gap-4">
                <dt className="text-muted-foreground">{WEEKDAYS[row.dayOfWeek]}</dt>
                <dd className="font-mono text-xs text-foreground/80 tabular-nums">{formatHoursRange(row)}</dd>
              </div>
            ))}
          </dl>
        </div>
      </div>
      <div className="border-t border-border">
        <div className="mx-auto flex max-w-7xl flex-col gap-2 px-5 py-6 text-xs text-muted-foreground sm:flex-row sm:items-center sm:justify-between sm:px-8">
          <p>
            © {year} {settings.shopName}. All rights reserved.
          </p>
          <p>Prices in IDR. Pay at the shop — cash or QRIS.</p>
        </div>
      </div>
    </footer>
  );
}

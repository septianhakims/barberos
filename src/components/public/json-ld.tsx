import type { BusinessSettingsView } from "@/server/queries/public";
import { WEEKDAYS, type OpeningHoursRow } from "@/lib/hours";
import { minuteToHHmm } from "@/lib/time";

/** schema.org BarberShop structured data for search engines (PRD LP-008). */
export function LocalBusinessJsonLd({
  settings,
  hours,
  stats,
}: {
  settings: BusinessSettingsView;
  hours: OpeningHoursRow[];
  stats: { averageRating: number; reviewCount: number };
}) {
  const baseUrl = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";
  const data = {
    "@context": "https://schema.org",
    "@type": "BarberShop",
    name: settings.shopName,
    url: baseUrl,
    telephone: settings.phone ?? undefined,
    email: settings.email ?? undefined,
    priceRange: "Rp",
    currenciesAccepted: "IDR",
    paymentAccepted: "Cash, QRIS",
    address: settings.address
      ? {
          "@type": "PostalAddress",
          streetAddress: settings.address,
          addressLocality: settings.city ?? undefined,
          addressCountry: "ID",
        }
      : undefined,
    openingHoursSpecification: hours
      .filter((h) => !h.isClosed)
      .map((h) => ({
        "@type": "OpeningHoursSpecification",
        dayOfWeek: `https://schema.org/${WEEKDAYS[h.dayOfWeek]}`,
        opens: minuteToHHmm(h.openMinute),
        closes: minuteToHHmm(h.closeMinute),
      })),
    aggregateRating:
      stats.reviewCount > 0
        ? {
            "@type": "AggregateRating",
            ratingValue: Number(stats.averageRating.toFixed(2)),
            reviewCount: stats.reviewCount,
            bestRating: 5,
          }
        : undefined,
  };

  return (
    <script
      type="application/ld+json"
      // JSON.stringify output with "<" escaped cannot break out of the script tag.
      dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, "\\u003c") }}
    />
  );
}

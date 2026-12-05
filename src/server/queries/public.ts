import "server-only";
import { cache } from "react";
import { db } from "@/server/db";
import { bookingDefaults, siteConfig } from "@/config/site";

/**
 * Read-only queries for the public website. Everything here is safe to show to
 * anonymous visitors: no customer PII beyond a reviewer's first name.
 * Wrapped in React `cache` so layout + page share one query per request.
 */

export const getBusinessSettings = cache(async () => {
  const settings = await db.businessSettings.findUnique({ where: { id: 1 } });
  return (
    settings ?? {
      id: 1,
      shopName: siteConfig.name,
      tagline: siteConfig.tagline,
      phone: null,
      whatsapp: null,
      email: null,
      address: null,
      city: null,
      mapsUrl: null,
      instagram: null,
      timezone: siteConfig.timezone,
      ...bookingDefaults,
      updatedAt: new Date(0),
    }
  );
});

export type BusinessSettingsView = Awaited<ReturnType<typeof getBusinessSettings>>;

export const getOperatingHours = cache(async () => {
  return db.operatingHours.findMany({ orderBy: { dayOfWeek: "asc" } });
});

export const getServiceMenu = cache(async () => {
  const categories = await db.serviceCategory.findMany({
    orderBy: { sortOrder: "asc" },
    include: {
      services: {
        where: { isActive: true },
        orderBy: { sortOrder: "asc" },
        select: {
          id: true,
          slug: true,
          name: true,
          description: true,
          durationMinutes: true,
          price: true,
          isFeatured: true,
        },
      },
    },
  });
  const uncategorised = await db.service.findMany({
    where: { isActive: true, categoryId: null },
    orderBy: { sortOrder: "asc" },
    select: {
      id: true,
      slug: true,
      name: true,
      description: true,
      durationMinutes: true,
      price: true,
      isFeatured: true,
    },
  });
  const groups = categories
    .filter((c) => c.services.length > 0)
    .map((c) => ({ id: c.id, name: c.name, slug: c.slug, services: c.services }));
  if (uncategorised.length > 0) {
    groups.push({ id: "other", name: "Other", slug: "other", services: uncategorised });
  }
  return groups;
});

export type ServiceMenuGroup = Awaited<ReturnType<typeof getServiceMenu>>[number];
export type PublicService = ServiceMenuGroup["services"][number];

async function getBarberRatings() {
  const rows = await db.review.groupBy({
    by: ["barberId"],
    where: { isPublished: true },
    _avg: { rating: true },
    _count: { _all: true },
  });
  return new Map(
    rows.map((r) => [r.barberId, { average: r._avg.rating ?? 0, count: r._count._all }]),
  );
}

const publicBarberSelect = {
  id: true,
  slug: true,
  title: true,
  bio: true,
  specialties: true,
  photoUrl: true,
  instagram: true,
  yearsExperience: true,
  user: { select: { name: true } },
} as const;

export const getPublicBarbers = cache(async () => {
  const [barbers, ratings] = await Promise.all([
    db.barber.findMany({
      where: { isActive: true, user: { isActive: true } },
      orderBy: { sortOrder: "asc" },
      select: publicBarberSelect,
    }),
    getBarberRatings(),
  ]);
  return barbers.map((b) => ({
    id: b.id,
    slug: b.slug,
    name: b.user.name,
    title: b.title,
    bio: b.bio,
    specialties: b.specialties,
    photoUrl: b.photoUrl,
    instagram: b.instagram,
    yearsExperience: b.yearsExperience,
    rating: ratings.get(b.id) ?? { average: 0, count: 0 },
  }));
});

export type PublicBarber = Awaited<ReturnType<typeof getPublicBarbers>>[number];

export const getPublicBarberBySlug = cache(async (slug: string) => {
  const barber = await db.barber.findFirst({
    where: { slug, isActive: true, user: { isActive: true } },
    select: {
      ...publicBarberSelect,
      services: {
        where: { service: { isActive: true } },
        select: {
          service: {
            select: { id: true, slug: true, name: true, durationMinutes: true, price: true, sortOrder: true },
          },
        },
      },
      schedules: {
        where: { isActive: true },
        orderBy: { dayOfWeek: "asc" },
        select: { dayOfWeek: true, startMinute: true, endMinute: true },
      },
      galleryItems: {
        where: { isPublished: true },
        orderBy: { sortOrder: "asc" },
        select: { id: true, imageUrl: true, alt: true, caption: true },
      },
    },
  });
  if (!barber) return null;
  const [ratingAgg, reviews] = await Promise.all([
    db.review.aggregate({
      where: { barberId: barber.id, isPublished: true },
      _avg: { rating: true },
      _count: { _all: true },
    }),
    getPublishedReviews({ barberId: barber.id, take: 6 }),
  ]);
  return {
    id: barber.id,
    slug: barber.slug,
    name: barber.user.name,
    title: barber.title,
    bio: barber.bio,
    specialties: barber.specialties,
    photoUrl: barber.photoUrl,
    instagram: barber.instagram,
    yearsExperience: barber.yearsExperience,
    services: barber.services.map((s) => s.service).sort((a, b) => a.sortOrder - b.sortOrder),
    schedules: barber.schedules,
    gallery: barber.galleryItems,
    rating: { average: ratingAgg._avg.rating ?? 0, count: ratingAgg._count._all },
    reviews,
  };
});

/** First name + last initial only: reviews are public, customers' full names are not. */
function publicReviewerName(fullName: string): string {
  const parts = fullName.trim().split(/\s+/);
  if (parts.length === 1) return parts[0];
  return `${parts[0]} ${parts[parts.length - 1][0]}.`;
}

export async function getPublishedReviews(opts: { take?: number; barberId?: string } = {}) {
  const reviews = await db.review.findMany({
    where: {
      isPublished: true,
      comment: { not: null },
      ...(opts.barberId ? { barberId: opts.barberId } : {}),
    },
    orderBy: [{ rating: "desc" }, { createdAt: "desc" }],
    // Over-fetch so we can show one review per customer.
    take: (opts.take ?? 6) * 5,
    select: {
      id: true,
      rating: true,
      comment: true,
      createdAt: true,
      customerId: true,
      customer: { select: { name: true } },
      barber: { select: { user: { select: { name: true } } } },
      appointment: { select: { items: { select: { serviceName: true }, orderBy: { sortOrder: "asc" }, take: 1 } } },
    },
  });
  // One review per customer and no repeated wording, so the selection reads naturally.
  const seenCustomers = new Set<string>();
  const seenComments = new Set<string>();
  const distinct = reviews.filter((r) => {
    const text = (r.comment ?? "").trim().toLowerCase();
    if (seenCustomers.has(r.customerId) || seenComments.has(text)) return false;
    seenCustomers.add(r.customerId);
    seenComments.add(text);
    return true;
  });
  return distinct.slice(0, opts.take ?? 6).map((r) => ({
    id: r.id,
    rating: r.rating,
    comment: r.comment ?? "",
    createdAt: r.createdAt,
    author: publicReviewerName(r.customer.name),
    barberName: r.barber.user.name,
    serviceName: r.appointment.items[0]?.serviceName ?? null,
  }));
}

export type PublicReview = Awaited<ReturnType<typeof getPublishedReviews>>[number];

export const getGallery = cache(async (take?: number) => {
  return db.galleryItem.findMany({
    where: { isPublished: true },
    orderBy: { sortOrder: "asc" },
    take,
    select: {
      id: true,
      imageUrl: true,
      alt: true,
      caption: true,
      barber: { select: { slug: true, user: { select: { name: true } } } },
    },
  });
});

export type PublicGalleryItem = Awaited<ReturnType<typeof getGallery>>[number];

/** Headline numbers for the landing/about pages, computed from persisted data. */
export const getShopStats = cache(async () => {
  const [completed, ratingAgg, barbers, maxYears] = await Promise.all([
    db.appointment.count({ where: { status: "COMPLETED" } }),
    db.review.aggregate({ where: { isPublished: true }, _avg: { rating: true }, _count: { _all: true } }),
    db.barber.count({ where: { isActive: true } }),
    db.barber.aggregate({ where: { isActive: true }, _max: { yearsExperience: true } }),
  ]);
  return {
    completedCuts: completed,
    averageRating: ratingAgg._avg.rating ?? 0,
    reviewCount: ratingAgg._count._all,
    barberCount: barbers,
    topExperienceYears: maxYears._max.yearsExperience ?? 0,
  };
});

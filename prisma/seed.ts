/**
 * BARBEROS development seed.
 *
 *   npm run db:seed        (or: npx prisma db seed)
 *
 * Wipes all application tables and recreates a realistic dataset:
 * settings, opening hours, service catalog, staff accounts, barber schedules,
 * customers, ~6 weeks of appointments (past + upcoming) with transactions,
 * reviews, notes, notifications and gallery items.
 *
 * Every seeded account uses the password from SEED_PASSWORD in .env.
 * Data is generated with a fixed PRNG seed, so runs are reproducible
 * (relative to "today").
 */
import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import {
  PrismaClient,
  type AppointmentStatus,
  type PaymentMethod,
  type Prisma,
} from "../src/generated/prisma/client";
import { hashPassword } from "../src/server/auth/password";
import {
  addShopDays,
  shopDateTime,
  shopDayOfWeek,
  toShopDate,
} from "../src/lib/time";
import { bookingDefaults } from "../src/config/site";

// ─────────────────────────── setup ───────────────────────────

const DATABASE_URL = process.env.DATABASE_URL;
const SEED_PASSWORD = process.env.SEED_PASSWORD;

if (!DATABASE_URL) throw new Error("DATABASE_URL is not set. See .env.example.");
if (!SEED_PASSWORD || SEED_PASSWORD.length < 8) {
  throw new Error("SEED_PASSWORD must be set in .env (min 8 characters). See .env.example.");
}
if (process.env.NODE_ENV === "production") {
  throw new Error("Refusing to run the destructive development seed with NODE_ENV=production.");
}

// Session in UTC: the driver adapter sends timestamps without an offset (see src/server/db.ts).
const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: DATABASE_URL, options: "-c TimeZone=UTC" }) });

/** Deterministic PRNG (mulberry32) so the dataset is reproducible. */
function createRng(seed: number) {
  let a = seed >>> 0;
  const next = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return {
    next,
    int: (min: number, max: number) => Math.floor(next() * (max - min + 1)) + min,
    pick: <T,>(items: readonly T[]): T => items[Math.floor(next() * items.length)],
    chance: (p: number) => next() < p,
  };
}
const rng = createRng(20261205);

const REF_ALPHABET = "23456789ABCDEFGHJKMNPQRSTVWXYZ";
const usedRefs = new Set<string>();
function bookingRef(): string {
  for (;;) {
    let code = "";
    for (let i = 0; i < 6; i++) code += REF_ALPHABET[Math.floor(rng.next() * REF_ALPHABET.length)];
    const ref = `BRB-${code}`;
    if (!usedRefs.has(ref)) {
      usedRefs.add(ref);
      return ref;
    }
  }
}

const receiptCounters = new Map<string, number>();
function receiptNumber(paidAt: Date): string {
  const day = toShopDate(paidAt).replaceAll("-", "");
  const n = (receiptCounters.get(day) ?? 0) + 1;
  receiptCounters.set(day, n);
  return `INV-${day}-${String(n).padStart(4, "0")}`;
}

const unsplash = (id: string, w = 1200) =>
  `https://images.unsplash.com/photo-${id}?auto=format&fit=crop&w=${w}&q=75`;

const minutes = (h: number, m = 0) => h * 60 + m;
const addMinutes = (d: Date, mins: number) => new Date(d.getTime() + mins * 60_000);

// ─────────────────────────── data ───────────────────────────

const CATEGORIES = [
  { name: "Haircuts", slug: "haircuts" },
  { name: "Beard & Shave", slug: "beard-shave" },
  { name: "Grooming", slug: "grooming" },
  { name: "Colour", slug: "colour" },
] as const;

type ServiceSeed = {
  slug: string;
  name: string;
  description: string;
  durationMinutes: number;
  price: number;
  category: (typeof CATEGORIES)[number]["slug"];
  isFeatured?: boolean;
};

/** PRD §4.7 example catalog (first four) plus a few common extras. Dummy prices. */
const SERVICES: ServiceSeed[] = [
  {
    slug: "haircut",
    name: "Haircut",
    description: "Consultation, precision cut and finish with product. Our signature service.",
    durationMinutes: 30,
    price: 45_000,
    category: "haircuts",
    isFeatured: true,
  },
  {
    slug: "haircut-wash",
    name: "Haircut + Wash",
    description: "Signature haircut with a relaxing shampoo, scalp massage and blow-dry.",
    durationMinutes: 45,
    price: 60_000,
    category: "haircuts",
    isFeatured: true,
  },
  {
    slug: "premium-haircut",
    name: "Premium Haircut",
    description:
      "Extended consultation, detailed scissor work, wash, hot towel and styling by a senior barber.",
    durationMinutes: 60,
    price: 85_000,
    category: "haircuts",
    isFeatured: true,
  },
  {
    slug: "hair-coloring",
    name: "Hair Coloring",
    description: "Full colour or highlights with professional-grade products and aftercare advice.",
    durationMinutes: 90,
    price: 150_000,
    category: "colour",
  },
  {
    slug: "beard-trim",
    name: "Beard Trim & Shape",
    description: "Clean lines, sculpted shape and beard oil finish.",
    durationMinutes: 20,
    price: 35_000,
    category: "beard-shave",
  },
  {
    slug: "hot-towel-shave",
    name: "Hot Towel Shave",
    description: "Traditional straight-razor shave with hot towels, pre-shave oil and cold finish.",
    durationMinutes: 30,
    price: 55_000,
    category: "beard-shave",
    isFeatured: true,
  },
  {
    slug: "kids-cut",
    name: "Kids Cut",
    description: "Haircut for boys up to 12 years old.",
    durationMinutes: 30,
    price: 40_000,
    category: "haircuts",
  },
  {
    slug: "grey-blending",
    name: "Grey Blending",
    description: "Subtle colour that softens grey for a natural, refreshed look.",
    durationMinutes: 45,
    price: 95_000,
    category: "colour",
  },
  {
    slug: "wash-style",
    name: "Wash & Style",
    description: "Shampoo, conditioning and styling — perfect before an event.",
    durationMinutes: 20,
    price: 30_000,
    category: "grooming",
  },
  {
    slug: "face-mask",
    name: "Charcoal Face Mask",
    description: "Deep-cleansing charcoal mask with hot towel. Add it to any service.",
    durationMinutes: 15,
    price: 25_000,
    category: "grooming",
  },
];

type BarberSeed = {
  name: string;
  email: string;
  phone: string;
  slug: string;
  title: string;
  bio: string;
  specialties: string[];
  photo: string;
  instagram: string;
  years: number;
  /** Weekday with no shift (0 = Sunday). */
  dayOff: number;
  shift: [number, number];
  breakAt: [number, number];
  /** Service slugs this barber does NOT perform. */
  excludes: string[];
};

const BARBERS: BarberSeed[] = [
  {
    name: "Raka Pratama",
    email: "raka@barberos.local",
    phone: "+6281200000101",
    slug: "raka-pratama",
    title: "Master Barber",
    bio: "Twelve years behind the chair. Raka trained in classic British barbering and is known for razor-sharp tapers and timeless side parts.",
    specialties: ["Classic cuts", "Tapers", "Hot towel shave"],
    photo: "1500648767791-00dcc994a43e",
    instagram: "@raka.cuts",
    years: 12,
    dayOff: 1,
    shift: [minutes(10), minutes(19)],
    breakAt: [minutes(13), minutes(14)],
    excludes: ["hair-coloring", "grey-blending"],
  },
  {
    name: "Dimas Aditya",
    email: "dimas@barberos.local",
    phone: "+6281200000102",
    slug: "dimas-aditya",
    title: "Senior Barber",
    bio: "Dimas lives for texture — crops, mullets and modern fringe work. Ask him about low-maintenance styles that still look sharp on day ten.",
    specialties: ["Textured crops", "Skin fades", "Styling"],
    photo: "1506794778202-cad84cf45f1d",
    instagram: "@dimas.fade",
    years: 8,
    dayOff: 2,
    shift: [minutes(12), minutes(21)],
    breakAt: [minutes(16), minutes(17)],
    excludes: [],
  },
  {
    name: "Bayu Saputra",
    email: "bayu@barberos.local",
    phone: "+6281200000103",
    slug: "bayu-saputra",
    title: "Colour Specialist",
    bio: "Bayu bridges barbering and colour. From grey blending to bold platinum, he builds colour that suits your skin tone and lifestyle.",
    specialties: ["Hair colouring", "Grey blending", "Scissor cuts"],
    photo: "1507003211169-0a1dd7228f2d",
    instagram: "@bayu.colour",
    years: 6,
    dayOff: 3,
    shift: [minutes(10), minutes(19)],
    breakAt: [minutes(12, 30), minutes(13, 30)],
    excludes: ["hot-towel-shave"],
  },
  {
    name: "Arif Nugroho",
    email: "arif@barberos.local",
    phone: "+6281200000104",
    slug: "arif-nugroho",
    title: "Barber",
    bio: "Precise, patient and great with first-timers and kids. Arif's beard sculpting has a loyal following.",
    specialties: ["Beard sculpting", "Kids cuts", "Buzz cuts"],
    photo: "1519085360753-af0119f7cbe7",
    instagram: "@arif.barber",
    years: 4,
    dayOff: 4,
    shift: [minutes(12), minutes(21)],
    breakAt: [minutes(17), minutes(18)],
    excludes: ["hair-coloring", "grey-blending", "premium-haircut"],
  },
];

const CUSTOMERS = [
  { name: "Andi Wijaya", email: "andi@example.com", phone: "+6281311110001" },
  { name: "Budi Santoso", email: "budi@example.com", phone: "+6281311110002" },
  { name: "Christian Halim", email: "christian@example.com", phone: "+6281311110003" },
  { name: "Daniel Kurniawan", email: "daniel@example.com", phone: "+6281311110004" },
  { name: "Eko Prasetyo", email: "eko@example.com", phone: "+6281311110005" },
  { name: "Fajar Ramadhan", email: "fajar@example.com", phone: "+6281311110006" },
  { name: "Gilang Mahendra", email: "gilang@example.com", phone: "+6281311110007" },
  { name: "Hendra Gunawan", email: "hendra@example.com", phone: "+6281311110008" },
  { name: "Irfan Maulana", email: "irfan@example.com", phone: "+6281311110009" },
  { name: "Joko Susilo", email: "joko@example.com", phone: "+6281311110010" },
  { name: "Kevin Tanoto", email: "kevin@example.com", phone: "+6281311110011" },
  { name: "Lukas Siregar", email: "lukas@example.com", phone: "+6281311110012" },
];

const WALK_IN_NAMES = ["Rizky", "Yusuf", "Teguh", "Wahyu", "Agus", "Hadi", "Rendy", "Fikri"];

const REVIEW_COMMENTS = [
  "Best fade I've had in Jakarta. Booking took less than a minute.",
  "Clean shop, great conversation and a sharp cut. Will be back.",
  "The hot towel shave is worth every rupiah. Proper old-school experience.",
  "On time, no waiting, exactly the cut I asked for.",
  "Finally a barber who listens. Grey blending looks completely natural.",
  "Great with my son, very patient. We both left happy.",
  "Premium haircut is a real treat — the attention to detail is unmatched.",
  "Consistent every single visit. That's why I keep coming back.",
  "Beard looks better than it has in years.",
  null,
];

const GALLERY = [
  { id: "1503951914875-452162b0f3f1", alt: "Barber finishing a classic taper", caption: "Classic taper" },
  { id: "1585747860715-2ba37e788b70", alt: "Barbershop interior with leather chairs", caption: "The shop floor" },
  { id: "1599351431202-1e0f0137899a", alt: "Clipper fade in progress", caption: "Skin fade" },
  { id: "1621605815971-fbc98d665033", alt: "Barber shaping a beard with clippers", caption: "Beard sculpt" },
  { id: "1622286342621-4bd786c2447c", alt: "Precision line-up with trimmer", caption: "Line-up" },
  { id: "1605497788044-5a32c7078486", alt: "Barber tools laid out on a counter", caption: "Tools of the trade" },
  { id: "1512690459411-b9245aed614b", alt: "Hot towel shave preparation", caption: "Hot towel shave" },
  { id: "1517832606299-7ae9b720a186", alt: "Scissor-over-comb haircut", caption: "Scissor work" },
  { id: "1567894340315-735d7c361db0", alt: "Finished textured crop", caption: "Textured crop" },
  { id: "1593702275687-f8b402bf1fb5", alt: "Client in the chair during a cut", caption: "In the chair" },
  { id: "1622287162716-f311baa1a2b8", alt: "Detail of a fresh fade", caption: "Fresh fade" },
  { id: "1532710093739-9470acff878f", alt: "Barber styling hair with a comb", caption: "Finishing touches" },
];

// ─────────────────────────── seed ───────────────────────────

async function wipe() {
  // Order-independent wipe of every application table.
  await prisma.$executeRawUnsafe(`
    TRUNCATE TABLE
      "audit_logs", "notifications", "customer_notes", "reviews", "transactions",
      "appointment_status_history", "appointment_items", "appointments",
      "gallery_items", "barber_time_off", "barber_breaks", "barber_schedules",
      "barber_services", "barbers", "services", "service_categories",
      "operating_hours", "business_settings", "password_reset_tokens", "sessions", "users"
    RESTART IDENTITY CASCADE
  `);
}

async function main() {
  const startedAt = Date.now();
  console.log("Seeding BARBEROS development data…");
  await wipe();

  const passwordHash = await hashPassword(SEED_PASSWORD!);

  // Settings & opening hours ------------------------------------------------
  await prisma.businessSettings.create({
    data: {
      id: 1,
      shopName: "BARBEROS",
      tagline: "The craft of the cut.",
      phone: "+62 21 5555 0123",
      whatsapp: "+6281255550123",
      email: "hello@barberos.local",
      address: "Jl. Senopati No. 88, Kebayoran Baru",
      city: "Jakarta Selatan",
      mapsUrl: "https://maps.google.com/?q=Jl.+Senopati+No.+88+Jakarta",
      instagram: "@barberos.jkt",
      ...bookingDefaults,
    },
  });

  await prisma.operatingHours.createMany({
    data: [0, 1, 2, 3, 4, 5, 6].map((dayOfWeek) => ({
      dayOfWeek,
      isClosed: false,
      openMinute: dayOfWeek === 0 ? minutes(11) : minutes(10),
      closeMinute: dayOfWeek === 0 ? minutes(19) : minutes(21),
    })),
  });

  // Catalog -----------------------------------------------------------------
  const categoryIds = new Map<string, string>();
  for (const [i, c] of CATEGORIES.entries()) {
    const row = await prisma.serviceCategory.create({ data: { ...c, sortOrder: i } });
    categoryIds.set(c.slug, row.id);
  }

  const services = new Map<string, { id: string; name: string; price: number; durationMinutes: number }>();
  for (const [i, s] of SERVICES.entries()) {
    const row = await prisma.service.create({
      data: {
        slug: s.slug,
        name: s.name,
        description: s.description,
        durationMinutes: s.durationMinutes,
        price: s.price,
        categoryId: categoryIds.get(s.category),
        isFeatured: s.isFeatured ?? false,
        sortOrder: i,
      },
    });
    services.set(s.slug, row);
  }

  // Staff -------------------------------------------------------------------
  const superAdmin = await prisma.user.create({
    data: {
      name: "Owner BARBEROS",
      email: "owner@barberos.local",
      phone: "+6281200000001",
      passwordHash,
      role: "SUPER_ADMIN",
    },
  });
  const admin = await prisma.user.create({
    data: {
      name: "Front Desk",
      email: "admin@barberos.local",
      phone: "+6281200000002",
      passwordHash,
      role: "ADMIN",
    },
  });

  type SeededBarber = { id: string; userId: string; seed: BarberSeed; serviceSlugs: string[] };
  const barbers: SeededBarber[] = [];
  for (const [i, b] of BARBERS.entries()) {
    const serviceSlugs = SERVICES.map((s) => s.slug).filter((slug) => !b.excludes.includes(slug));
    const row = await prisma.barber.create({
      data: {
        slug: b.slug,
        title: b.title,
        bio: b.bio,
        specialties: b.specialties,
        photoUrl: unsplash(b.photo, 900),
        instagram: b.instagram,
        yearsExperience: b.years,
        sortOrder: i,
        user: {
          create: { name: b.name, email: b.email, phone: b.phone, passwordHash, role: "BARBER" },
        },
        services: {
          create: serviceSlugs.map((slug) => ({ serviceId: services.get(slug)!.id })),
        },
        schedules: {
          create: [0, 1, 2, 3, 4, 5, 6]
            .filter((d) => d !== b.dayOff)
            .map((dayOfWeek) => ({
              dayOfWeek,
              // Sunday shop hours are shorter: clamp shifts to 11:00–19:00.
              startMinute: dayOfWeek === 0 ? Math.max(b.shift[0], minutes(11)) : b.shift[0],
              endMinute: dayOfWeek === 0 ? Math.min(b.shift[1], minutes(19)) : b.shift[1],
            })),
        },
        breaks: { create: [{ startMinute: b.breakAt[0], endMinute: b.breakAt[1], label: "Lunch" }] },
      },
    });
    barbers.push({ id: row.id, userId: row.userId, seed: b, serviceSlugs });
  }

  // Customers ---------------------------------------------------------------
  const customers: { id: string; name: string }[] = [];
  for (const c of CUSTOMERS) {
    const createdAt = new Date(Date.now() - rng.int(40, 200) * 86_400_000);
    const row = await prisma.user.create({
      data: { ...c, passwordHash, role: "CUSTOMER", createdAt },
    });
    customers.push({ id: row.id, name: row.name });
  }

  // Time off: one barber has a day of leave next week ------------------------
  const today = toShopDate(new Date());
  const leaveDay = addShopDays(today, 5);
  await prisma.barberTimeOff.create({
    data: {
      barberId: barbers[2].id,
      startAt: shopDateTime(leaveDay, 0),
      endAt: shopDateTime(leaveDay, 1440),
      reason: "Personal leave",
    },
  });

  // Appointments ------------------------------------------------------------
  const now = new Date();
  const PAST_DAYS = 35;
  const FUTURE_DAYS = 10;
  const SERVICE_WEIGHTS: [string, number][] = [
    ["haircut", 30],
    ["haircut-wash", 18],
    ["premium-haircut", 12],
    ["beard-trim", 10],
    ["hot-towel-shave", 8],
    ["kids-cut", 5],
    ["hair-coloring", 4],
    ["grey-blending", 4],
    ["wash-style", 5],
  ];
  const pickWeighted = (allowed: string[]) => {
    const pool = SERVICE_WEIGHTS.filter(([slug]) => allowed.includes(slug));
    const total = pool.reduce((s, [, w]) => s + w, 0);
    let r = rng.next() * total;
    for (const [slug, w] of pool) {
      if ((r -= w) <= 0) return slug;
    }
    return pool[0][0];
  };

  let created = 0;
  let reviewsCreated = 0;

  for (let offset = -PAST_DAYS; offset <= FUTURE_DAYS; offset++) {
    const date = addShopDays(today, offset);
    const dow = shopDayOfWeek(date);
    const isFuture = offset > 0;
    const isToday = offset === 0;

    for (const barber of barbers) {
      if (barber.seed.dayOff === dow) continue;
      if (date === leaveDay && barber.id === barbers[2].id) continue;

      const shiftStart = dow === 0 ? Math.max(barber.seed.shift[0], minutes(11)) : barber.seed.shift[0];
      const shiftEnd = dow === 0 ? Math.min(barber.seed.shift[1], minutes(19)) : barber.seed.shift[1];
      const [breakStart, breakEnd] = barber.seed.breakAt;
      // Busier in the past (history) than in the future (bookings still coming in).
      const fillRate = isFuture ? Math.max(0.12, 0.45 - offset * 0.04) : isToday ? 0.6 : 0.62;

      let cursor = shiftStart;
      while (cursor < shiftEnd) {
        if (!rng.chance(fillRate)) {
          cursor += 15;
          continue;
        }

        const items = [pickWeighted(barber.serviceSlugs)];
        if (items[0].startsWith("haircut") && barber.serviceSlugs.includes("beard-trim") && rng.chance(0.18)) {
          items.push("beard-trim");
        }
        const snapshot = items.map((slug, sortOrder) => {
          const s = services.get(slug)!;
          return {
            serviceId: s.id,
            serviceName: s.name,
            price: s.price,
            durationMinutes: s.durationMinutes,
            sortOrder,
          };
        });
        const totalDuration = snapshot.reduce((sum, i) => sum + i.durationMinutes, 0);
        const totalPrice = snapshot.reduce((sum, i) => sum + i.price, 0);
        const endMinute = cursor + totalDuration;

        // Must fit inside the shift and not overlap the break.
        if (endMinute > shiftEnd) break;
        if (cursor < breakEnd && endMinute > breakStart) {
          cursor = breakEnd;
          continue;
        }

        const startAt = shopDateTime(date, cursor);
        const endAt = shopDateTime(date, endMinute);

        // Walk-ins only happen in the past/today.
        const isWalkIn = !isFuture && rng.chance(0.15);
        const customer = isWalkIn ? null : rng.pick(customers);

        // Status relative to the real current time.
        let status: AppointmentStatus;
        if (endAt <= now) {
          const r = rng.next();
          status = r < 0.86 ? "COMPLETED" : r < 0.93 ? "CANCELLED" : "NO_SHOW";
          if (isWalkIn) status = "COMPLETED";
        } else if (startAt <= now) {
          status = "IN_PROGRESS";
        } else {
          const r = rng.next();
          status = r < 0.88 ? "CONFIRMED" : r < 0.94 ? "PENDING" : "CANCELLED";
        }

        const bookedAt = isWalkIn
          ? addMinutes(startAt, -5)
          : new Date(Math.min(startAt.getTime() - rng.int(2, 120) * 3_600_000, now.getTime() - 60_000));

        const history: Prisma.AppointmentStatusHistoryCreateWithoutAppointmentInput[] = [];
        const at = (mins: number) => addMinutes(startAt, mins);
        const staffId = admin.id;
        history.push({
          fromStatus: null,
          toStatus: status === "PENDING" ? "PENDING" : "CONFIRMED",
          createdAt: bookedAt,
          changedBy: customer ? { connect: { id: customer.id } } : { connect: { id: staffId } },
          note: isWalkIn ? "Walk-in" : "Booked online",
        });

        const data: Prisma.AppointmentCreateInput = {
          reference: bookingRef(),
          startAt,
          endAt,
          status,
          source: isWalkIn ? "WALK_IN" : "ONLINE",
          totalPrice,
          totalDuration,
          createdAt: bookedAt,
          barber: { connect: { id: barber.id } },
          items: { create: snapshot },
        };
        if (customer) data.customer = { connect: { id: customer.id } };
        else {
          data.guestName = rng.pick(WALK_IN_NAMES);
          data.createdBy = { connect: { id: staffId } };
        }

        if (status === "IN_PROGRESS" || status === "COMPLETED") {
          data.checkedInAt = at(-rng.int(2, 10));
          history.push({ fromStatus: "CONFIRMED", toStatus: "CHECKED_IN", createdAt: data.checkedInAt, changedBy: { connect: { id: staffId } } });
        }
        if (status === "IN_PROGRESS" || status === "COMPLETED") {
          data.startedAt = at(rng.int(0, 4));
          history.push({ fromStatus: "CHECKED_IN", toStatus: "IN_PROGRESS", createdAt: data.startedAt, changedBy: { connect: { id: barber.userId } } });
        }
        if (status === "COMPLETED") {
          data.completedAt = at(totalDuration - rng.int(0, 5));
          history.push({ fromStatus: "IN_PROGRESS", toStatus: "COMPLETED", createdAt: data.completedAt });
        }
        if (status === "CANCELLED") {
          const cancelAt = new Date(Math.min(addMinutes(startAt, -rng.int(150, 2000)).getTime(), now.getTime() - 60_000));
          data.cancelledAt = cancelAt < bookedAt ? addMinutes(bookedAt, 5) : cancelAt;
          data.cancelReason = rng.pick(["Change of plans", "Feeling unwell", "Work meeting", "Rescheduling"]);
          if (customer) data.cancelledBy = { connect: { id: customer.id } };
          history.push({ fromStatus: "CONFIRMED", toStatus: "CANCELLED", createdAt: data.cancelledAt, note: data.cancelReason });
        }
        if (status === "NO_SHOW") {
          history.push({
            fromStatus: "CONFIRMED",
            toStatus: "NO_SHOW",
            createdAt: at(bookingDefaults.noShowGraceMinutes + 1),
            changedBy: { connect: { id: staffId } },
          });
        }

        data.statusHistory = { create: history };

        if (status === "COMPLETED") {
          const discount = rng.chance(0.08) ? Math.round(totalPrice * 0.1 / 1000) * 1000 : 0;
          const method: PaymentMethod = rng.chance(0.55) ? "QRIS" : "CASH";
          const paidAt = addMinutes(data.completedAt as Date, 2);
          data.transaction = {
            create: {
              receiptNumber: receiptNumber(paidAt),
              subtotal: totalPrice,
              discount,
              total: totalPrice - discount,
              method,
              status: "PAID",
              paymentRef: method === "QRIS" ? `QR${rng.int(100000000, 999999999)}` : null,
              paidAt,
              recordedBy: { connect: { id: staffId } },
              createdAt: paidAt,
            },
          };
          if (customer && rng.chance(0.3)) {
            data.review = {
              create: {
                customer: { connect: { id: customer.id } },
                barber: { connect: { id: barber.id } },
                rating: rng.chance(0.75) ? 5 : rng.chance(0.8) ? 4 : 3,
                comment: rng.pick(REVIEW_COMMENTS),
                createdAt: addMinutes(paidAt, rng.int(30, 2000)),
              },
            };
            reviewsCreated++;
          }
        } else if (status === "IN_PROGRESS") {
          data.transaction = {
            create: {
              receiptNumber: receiptNumber(now),
              subtotal: totalPrice,
              total: totalPrice,
              status: "UNPAID",
            },
          };
        }

        await prisma.appointment.create({ data });
        created++;
        // Small random gap between clients.
        cursor = endMinute + (rng.chance(0.5) ? 0 : 15);
      }
    }
  }

  // Customer notes ----------------------------------------------------------
  const NOTES = [
    "Prefers a #2 on the sides, scissors on top. No product.",
    "Sensitive scalp — use the gentle shampoo.",
    "Likes a low fade, always asks for a hard part.",
    "Allergic to fragrance in aftershave.",
    "Usually brings his son along — book back-to-back slots.",
  ];
  for (const [i, body] of NOTES.entries()) {
    await prisma.customerNote.create({
      data: { customerId: customers[i].id, authorId: admin.id, body },
    });
  }

  // Notifications for upcoming bookings --------------------------------------
  const upcoming = await prisma.appointment.findMany({
    where: { startAt: { gt: now }, status: { in: ["CONFIRMED", "PENDING"] }, customerId: { not: null } },
    select: { customerId: true, reference: true, status: true, startAt: true },
    orderBy: { startAt: "asc" },
  });
  await prisma.notification.createMany({
    data: upcoming.map((a) => ({
      userId: a.customerId!,
      type: a.status === "PENDING" ? ("BOOKING_PENDING" as const) : ("BOOKING_CONFIRMED" as const),
      title: a.status === "PENDING" ? "Booking received" : "Booking confirmed",
      body: `Your booking ${a.reference} is ${a.status === "PENDING" ? "awaiting confirmation" : "confirmed"}.`,
      link: `/account/appointments/${a.reference}`,
    })),
  });

  // Gallery -----------------------------------------------------------------
  await prisma.galleryItem.createMany({
    data: GALLERY.map((g, i) => ({
      imageUrl: unsplash(g.id),
      alt: g.alt,
      caption: g.caption,
      barberId: barbers[i % barbers.length].id,
      sortOrder: i,
    })),
  });

  await prisma.auditLog.create({
    data: {
      actorId: superAdmin.id,
      action: "seed.run",
      entityType: "system",
      metadata: { appointments: created, reviews: reviewsCreated },
    },
  });

  const counts = {
    users: await prisma.user.count(),
    barbers: await prisma.barber.count(),
    services: await prisma.service.count(),
    appointments: created,
    transactions: await prisma.transaction.count(),
    reviews: reviewsCreated,
    galleryItems: GALLERY.length,
  };
  console.table(counts);
  console.log(`Done in ${((Date.now() - startedAt) / 1000).toFixed(1)}s.`);
  console.log("Login with any seeded email and the SEED_PASSWORD from your .env:");
  console.log("  owner@barberos.local (Super Admin), admin@barberos.local (Admin),");
  console.log("  raka@barberos.local (Barber), andi@example.com (Customer)");
}

main()
  .catch((err) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

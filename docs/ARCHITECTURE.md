# BARBEROS — Architecture & Decisions

Source of truth: `BARBEROS_PRD_v1.pdf` (v1.0, 5 Dec 2026). This file records how the PRD
is implemented and every assumption made where the PRD is silent.

## Stack (installed versions)

| Layer | Choice | Version |
| --- | --- | --- |
| Framework | Next.js App Router + TypeScript (strict) | 16.5.0 / TS 5.9 |
| UI runtime | React | 19.3 |
| Styling | Tailwind CSS v4 (CSS-first config in `globals.css`) | 4.3 |
| Components | shadcn/ui (radix-nova style) + Lucide | shadcn 4.x |
| Motion | GSAP + @gsap/react (`useGSAP`), ScrollTrigger, SplitText | 3.15 |
| DB | PostgreSQL (local install or optional docker-compose) | 15+ |
| ORM | Prisma 7 (`prisma-client` generator + `@prisma/adapter-pg`) | 7.10.1 |
| Validation / forms | Zod 4, React Hook Form, @hookform/resolvers | 4.6 / 7.x |
| Charts | Recharts | 3.x |
| Dates | date-fns 4 + @date-fns/tz | — |

Prisma's npm `latest` tag currently points at an 8.0 release candidate; we pin the stable 7.10.1.

## Folder layout

```
prisma/
  schema.prisma          # data model (Phase 2)
  migrations/            # SQL migrations, incl. hand-written exclusion constraint
  seed.ts                # development seed data
prisma.config.ts         # Prisma 7 config (datasource URL from env, seed command)
src/
  app/
    (public)/            # landing, /services, /barbers, /gallery, /about
    (auth)/              # /login, /register, password reset
    booking/             # /booking/service → barber → schedule → confirmation
    account/             # customer area
    admin/               # admin + super admin dashboard
    barber/              # barber workspace
  components/
    ui/                  # shadcn primitives (generated, lightly patched)
    motion/              # GSAP primitives (Reveal, …)
    public/ booking/ dashboard/ shared/
  config/site.ts         # brand constants + business-setting defaults
  lib/                   # framework-agnostic helpers (env, format, gsap, utils)
  server/                # server-only code — never imported by client components
    db.ts                # Prisma client singleton
    auth/                # sessions, password hashing, RBAC guards (DAL)
    services/            # business logic: booking, availability, appointments, …
    validation/          # shared Zod schemas
  generated/prisma/      # Prisma client output (git-ignored, built on postinstall)
```

Rules:
- Business rules live in `src/server/services/*`, never in components.
- Every mutation is a Server Action (or Route Handler) that (1) authenticates, (2) authorizes
  by role/ownership, (3) validates input with Zod, (4) calls a service.
- Authorization is enforced on the server in the data-access layer. `proxy.ts` only does an
  optimistic redirect for UX; it is not the security boundary.

## Rendering strategy

`cacheComponents` (enabled by the Next 16.5 scaffold) is **disabled**. Nearly every non-marketing
page depends on the session or live availability; standard dynamic rendering keeps the auth and
data-freshness model simple and correct for the MVP. Public pages can be revisited for caching later.

## Key assumptions (PRD §13 defaults adopted)

| Topic | Decision |
| --- | --- |
| Outlets | Single outlet. Tables carry no outlet FK yet; adding one later is additive. |
| Booking approval | Auto-confirm on successful reservation (setting toggle allows manual approval → `PENDING`). |
| Account | Booking requires a customer account. Admin can create walk-in bookings for guests. |
| Payment | Pay at shop. Staff records CASH or QRIS manually; payment status is separate from appointment status. No gateway. |
| Booking window | 14 days ahead, configurable. |
| Minimum notice | 60 minutes, configurable (PRD asks for it but gives no value). |
| Slot interval | 15 minutes, configurable. |
| Cancellation cutoff | 2 hours before start, configurable. Staff may cancel any time. |
| No-show grace | 15 minutes after start, configurable. |
| Barber selection | Specific barber + "Any available barber" (BK-003 Should) — assigned server-side to the first free qualified barber. |
| Multi-service booking | Services booked back-to-back with one barber; total duration = sum of durations. |
| Timezone | All timestamps stored as `timestamptz` (UTC). Operating hours/shifts are wall-clock times interpreted in `Asia/Jakarta`. |
| Currency | IDR stored as integer rupiah. |
| Auth | Self-hosted email + password (bcrypt), opaque session token in an httpOnly cookie, hashed in DB. No paid auth provider. Password reset generates a one-time token; with no email service configured, the reset link is logged to the server console in development. |
| Double booking | PostgreSQL `EXCLUDE USING gist (barber_id WITH =, tstzrange(start_at, end_at) WITH &&) WHERE (status is active)` plus server revalidation inside a transaction. |
| Notifications (BK-011) | In-app notification records + on-screen confirmation. External channels (WhatsApp/email) are post-MVP. |
| Images | Development imagery from Unsplash's free CDN (no API key); replace with the shop's own photos. |
| Theme | Single dark theme across public site and dashboards. |
| QA | Automated tests are out of scope until requested (per instructions). |

## Database (Phase 2)

- Schema: `prisma/schema.prisma` (21 tables, snake_case via `@@map`). Prisma 7 does **not** regenerate
  the client on `migrate dev`, so `npm run db:migrate` runs `prisma generate` afterwards.
- Hand-written SQL in `prisma/migrations/*_init/migration.sql` (bottom section):
  - `btree_gist` extension + `appointments_no_overlap` EXCLUDE constraint — one barber cannot hold two
    overlapping appointments unless one is `CANCELLED`/`NO_SHOW`. Ranges are half-open `[)`, so
    back-to-back bookings are allowed. A rejected insert raises SQLSTATE `23P01`, which the booking
    service maps to "slot no longer available".
  - CHECK constraints: positive durations/prices, valid weekdays and minute ranges, singleton settings
    row, transaction amount arithmetic, `PAID` requires method + `paid_at`, rating 1–5.
  - Case-insensitive unique index on `lower(email)`.
- Prisma's diff ignores these constraints (verified: a follow-up `migrate dev` produces an empty migration).
- **Session timezone is forced to UTC** (`options: "-c TimeZone=UTC"` on `PrismaPg` in `src/server/db.ts` and
  `prisma/seed.ts`). The Prisma 7 driver adapter sends and reads `timestamptz` values without an offset. On a
  server whose `TimeZone` is not UTC, every stored instant would otherwise be shifted by that offset, and
  database-side `now()` would disagree with the app.
- Seed: `npm run db:seed` truncates all tables and loads reproducible demo data (fixed PRNG seed,
  relative to today). Every seeded account uses `SEED_PASSWORD` from `.env`. Refuses to run with
  `NODE_ENV=production`.

## Public website (Phase 3)

- Routes in `src/app/(public)`: `/`, `/services`, `/barbers`, `/barbers/[slug]`, `/gallery`, `/about`,
  plus `sitemap.xml`, `robots.txt`, a BarberShop JSON-LD block and per-page metadata (LP-008).
- Data: `src/server/queries/public.ts` (read-only, no customer PII; reviewers shown as "First L.").
- Rendering: ISR with `revalidate = 300`. The production build therefore needs the database. Admin
  edits (Phase 6) will call `revalidatePath` so changes show immediately.
- "Open now" status is computed in the browser (`OpenStatus`) so a cached page never shows stale state.
- Motion system (GSAP, all via `src/lib/gsap.ts` + `useGSAP`, all respecting `prefers-reduced-motion`):
  - `Reveal` — fade/rise for `[data-reveal]` children; `mode="batch"` uses `ScrollTrigger.batch`.
    CSS pre-hides markers only inside `[data-reveal-root]` and only with JS + motion enabled.
  - `Hero` — SplitText line masks + clip-path frame wipe timeline, scrubbed scroll-out parallax.
  - `Marquee` (infinite ticker, speeds up on wheel), `ScrollWords` (scrubbed word highlight),
    `Parallax` (scrubbed image drift), `GalleryRail` (pinned horizontal scroll with
    `containerAnimation`, desktop only), header hide-on-scroll.
  - `ScrollRefresh` re-measures ScrollTriggers after fonts/images load and on navigation.

## Authentication & authorization (Phase 4)

- **Sessions** (`src/server/auth/session.ts`): 256-bit random token in an httpOnly, SameSite=Lax cookie
  (`Secure` in production), 30-day expiry. The DB stores only `HMAC-SHA256(SESSION_SECRET, token)`, so a DB
  leak alone can't forge sessions. Logout deletes the row; password reset revokes all sessions;
  password change revokes all *other* sessions. Deactivated users are treated as signed out.
- **Passwords**: bcrypt cost 12; policy ≥ 8 chars with a letter and a number, ≤ 72 chars (bcrypt limit).
  Login compares against a real dummy hash when the email doesn't exist (no timing-based enumeration)
  and always returns "Incorrect email or password".
- **Rate limiting** (`src/server/rate-limit.ts`): in-memory, per instance — login 8 / 15 min per IP+email,
  register 10 / h per IP, reset 5 / 15 min per IP. Move to a shared store before scaling out.
- **Password reset**: one-time token (HMAC stored), 1-hour expiry, newest link only. Same response for
  known and unknown emails. No email provider in the MVP: in development the link is printed to the
  server console (`[auth] Password reset link …`).
- **Authorization layers**
  1. `src/proxy.ts` — optimistic redirect to `/login?next=` when no session cookie (UX only).
  2. Layout guards — `requireRole()` in `app/admin`, `app/barber`, `app/account` layouts (and again in
     each page). Wrong role → `/forbidden` (Next's `forbidden()` is still experimental).
  3. Data scoping — customer queries always filter by the caller's id; another customer's booking
     reference returns 404 (TC-006). Barbers only query their own `barber_id`.
  4. Server Actions call `assertUser()/assertRole()` and validate input with the same Zod schemas
     the forms use (`src/lib/validation`).
- **Open redirects**: `?next=` accepts only same-site relative paths that the role may access.
- Public pages stay cached; the header loads the signed-in identity from `GET /api/me` (first name +
  role only, `no-store`).

## Booking system (Phase 5)

Flow (PRD §7): `/booking/service` → `/booking/barber` → `/booking/schedule` → `/booking/confirmation`.

- **State in the URL.** `?services=a,b&barber=<slug|any>&date=yyyy-MM-dd&time=HH:mm`. Every step is linkable,
  survives the sign-in redirect, and needs no client store. `src/lib/validation/booking.ts` parses it leniently for
  pages and strictly for actions.
- **Barber preselection.** A barber profile links to `/booking/service?barber=<slug>`. The menu then shows only that
  barber's services, and the flow skips the barber step.
- **Account required.** Steps 1–3 are public. `/booking/confirmation` is protected by the proxy and `requireUser`.
  Staff accounts see a notice instead of the form.

Service layer (`src/server/services/`; UI and actions contain no booking rules):

| File | Responsibility |
|---|---|
| `availability-core.ts` | Pure slot engine. Computes shift ∩ opening hours, minus breaks, time off and active appointments. Starts are aligned to the slot interval from local midnight, and the full duration must fit. Starts are offered only from `now + minimum notice`. |
| `availability.ts` | Loads a whole date range in 4 queries and resolves active services and eligible barbers (barbers offering *all* chosen services). |
| `booking.ts` | Implements `createBooking`, `cancelBooking`, `rescheduleBooking` and `isCustomerEditable`, and throws `BookingError` with a code. |
| `appointment-status.ts` | Holds the transition map and `transitionAppointment`: a conditional update plus a status-history row in one transaction. |
| `notifications.ts` | Writes in-app notifications inside the caller's transaction. |

Concurrency (TC-004):

1. Availability is revalidated on the server at confirmation time.
2. The insert runs in a transaction.
3. The `appointments_no_overlap` EXCLUDE constraint is the final arbiter. Its SQLSTATE 23P01 is detected in
   `src/server/db-errors.ts` (Prisma 7 + adapter-pg exposes it at `meta.driverAdapterError.cause.originalCode`).
4. For "any barber", a lost race falls through to the next free barber. The barber with the lighter day is preferred.
5. Per-customer rules use `pg_advisory_xact_lock(hashtext(customer_id))` so they cannot be raced from two tabs:
   - at most 3 upcoming bookings;
   - no overlapping own bookings.

Customer rules:

- **Cancel and reschedule.** Allowed while the booking is Pending or Confirmed and the start time is at least the
  cancellation cutoff away (default 2 h). Inside the cutoff, the page offers WhatsApp contact instead.
- **Reschedule scope.** Rescheduling keeps the same barber, services and price snapshot. The booking's own time
  does not block itself.
- **Releasing time.** A cancellation releases the slot as soon as it commits, because the EXCLUDE constraint and
  availability both ignore Cancelled and No Show appointments.
- **Payment.** No transaction row is created at booking time. Staff record payment at the shop (Phase 6).

Not in PRD — assumed limits (`bookingLimits` in `src/config/site.ts`):

- a maximum of 4 services per booking;
- a maximum of 240 min online;
- a maximum of 3 upcoming bookings per customer.

Dev logging: `logging.serverFunctions: false` in `next.config.ts`. Next 16 otherwise prints Server Action
arguments, including passwords, to the terminal.

## Management dashboard (Phase 6)

Two workspaces share `DashboardShell` (sidebar, mobile drawer, notification bell):

- `/admin/*`: `ADMIN` and `SUPER_ADMIN`. `/admin/users` is `SUPER_ADMIN` only.
- `/barber/*`: `BARBER` only.

Every page re-checks the role with `requireRole`, and every Server Action re-checks it with `actor(roles)` in
`src/server/actions/management.ts`.

| Area | Route | Notes |
|---|---|---|
| Dashboard | `/admin/dashboard` | KPIs, today's queue, recent payments, popular services, barber performance. |
| Appointments | `/admin/appointments`, `/[reference]`, `/new` | Day view with filters; status actions; walk-in / phone booking. |
| Payments | `/admin/transactions`, `/[receipt]` | Filters, period summary, printable receipt. |
| Catalog | `/admin/services` | Create/edit services and categories. Price edits never touch booked snapshots. |
| Barbers | `/admin/barbers`, `/new`, `/[id]` | Profile, services, weekly shifts, breaks, time off, active toggle. |
| Customers | `/admin/customers`, `/[id]` | History, spend, staff-only service notes. |
| Reports | `/admin/reports` | 7/30/90-day presets or custom range (max 366 days). Every chart has a table view. |
| Settings | `/admin/settings` | Business profile, booking rules, opening hours, recent audit log. |
| Users | `/admin/users` | Role change, deactivate, create admin accounts. |
| Barber | `/barber/dashboard`, `/appointments`, `/schedule`, `/profile` | Own appointments only; customers by first name; notes; bio. |
| Customer | `/account/appointments/[reference]/receipt` | Own paid receipt only. |

Service layer:

| File | Responsibility |
|---|---|
| `services/operations.ts` | `allowedNextStatuses`, `changeAppointmentStatus`, `recordPayment`, `refundPayment`. |
| `services/management.ts` | Catalog, barbers, schedules, settings, notes, users. Every staff-management write is audited; a barber editing their own bio is not. |
| `audit.ts` | Writes `audit_logs` rows inside the caller's transaction. |

Status rules:

- **Barbers** may only check in, start, complete or mark no-show, and only on their own appointments.
  Another barber's reference returns 404.
- **Admins** may also confirm and cancel. A cancel needs a reason, which is shown to the customer.
- **Check-in** is only allowed on the appointment day.
- **No-show** is only allowed after start + grace (`noShowGraceMinutes`).

Payment rules (PRD §4.9, no gateway):

- Starting a service opens an `UNPAID` bill. A cancel or no-show voids an unpaid bill.
- Staff record Cash or QRIS only after receiving the money. QRIS requires the reference from the merchant app.
- Discount is a fixed amount. Refunds may be partial; a full refund sets the status to `REFUNDED`.
- Revenue figures are net of refunds and are grouped by payment date.

Account rules:

- A role change or deactivation deletes the user's sessions, so new permissions apply at once.
- Users cannot change their own role or deactivate themselves.
- Barber accounts are created together with their barber profile, never from the Users page.


## Production hardening (Phase 7)

Security headers (`next.config.ts`, every route):

- `nosniff`, `X-Frame-Options: DENY`, a strict referrer policy and a locked-down `Permissions-Policy`.
- A CSP limited to `frame-ancestors`, `base-uri`, `form-action` and `object-src`. A full `script-src` policy needs
  per-request nonces, which would make every page dynamic.
- HSTS in production.

Errors:

- `error.tsx` exists in every area (public, auth, account, admin, barber), and `global-error.tsx` covers the root
  layout. They use Next 16's `retry()` and show the error digest.
- `src/instrumentation.ts` (`onRequestError`) logs one JSON line per server error. The line holds the digest,
  method, path without the query string, route, message and a trimmed stack. It never logs headers, cookies or
  bodies.

Loading states:

- `loading.tsx` exists only on leaf pages that never call `notFound()`: the admin dashboard, admin reports and the
  barber dashboard.
- A loading boundary streams the response, so a later `notFound()` would return HTTP 200 instead of 404. Detail
  pages therefore render without one.

Performance (PRD target LCP ≤ 2.5 s):

- Above-the-fold content uses the CSS `.intro` entrance (`globals.css`, `introDelay()` in `src/lib/motion.ts`).
  This covers page headers, the home hero copy, the barber profile hero, the first row of barber cards and the
  first gallery tiles. It starts with the first paint instead of waiting for the JS bundle.
- GSAP still drives the photo wipe, scroll reveals below the fold, and parallax.
- The first visible image on each page is preloaded.

Measured on the production build:

| Condition | LCP |
|---|---|
| Desktop | 0.1–1.0 s on all 8 public pages |
| Throttled mobile (1.6 Mbps, 150 ms latency, 4× CPU) | 1.1–1.6 s |

Sessions: creating a session deletes that user's expired sessions.

Customers see in-app notifications (confirmations, staff cancellations, payments) through the bell in the account
header.

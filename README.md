# BARBEROS

Online booking and shop management for a single barbershop.

- **Customers** browse services and barbers, book a chair, and manage their bookings.
- **Barbers** run their day from their own workspace.
- **Admins** handle appointments, walk-ins, payments, the catalog, staff schedules, customers and reports.

Built with Next.js 16 (App Router), TypeScript, Tailwind CSS v4, shadcn/ui, PostgreSQL, Prisma 7, Zod, React Hook Form, Recharts and GSAP. Everything runs locally against your own PostgreSQL, with no paid services or API keys.

Architecture, business rules and design decisions are documented in [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

## Requirements

- Node.js 20.19 or newer.
- PostgreSQL 15 or newer, from either source:
  - a local install;
  - the optional Docker service in `docker-compose.yml`.

## Setup

1. Install dependencies. This also generates the Prisma client.

   ```bash
   npm install
   ```

2. Create your environment file. Then replace every placeholder in `.env`.

   ```bash
   cp .env.example .env
   ```

   | Variable | Purpose |
   |---|---|
   | `DATABASE_URL` | PostgreSQL connection string. |
   | `SESSION_SECRET` | At least 32 random characters. Generate one with the command shown in `.env.example`. |
   | `NEXT_PUBLIC_APP_URL` | Public base URL, e.g. `http://localhost:3000`. |
   | `SEED_PASSWORD` | Development only. Password for every account the seed creates. |
   | `POSTGRES_*` | Only needed for the Docker database. |

   `.env` is git-ignored. Never commit it.

3. Start PostgreSQL. Skip this step if you already have it running.

   ```bash
   docker compose --env-file .env up -d
   ```

4. Create the schema and load demo data.

   ```bash
   npm run db:migrate
   npm run db:seed
   ```

   **Warning:** `db:seed` deletes all data in the application tables before it loads the demo data.

5. Run the app at http://localhost:3000.

   ```bash
   npm run dev
   ```

## Demo accounts

All seeded accounts use the `SEED_PASSWORD` from your `.env`.

| Role | Email | Lands on |
|---|---|---|
| Super admin | `owner@barberos.local` | `/admin/dashboard`, including Users & roles |
| Admin | `admin@barberos.local` | `/admin/dashboard` |
| Barber | `raka@barberos.local`, also `dimas@`, `bayu@` and `arif@` | `/barber/dashboard` |
| Customer | `andi@example.com`, also `budi@`, `christian@` and others | `/account/appointments` |

New customers can also sign up at `/register`.

## Scripts

| Command | What it does |
|---|---|
| `npm run dev` | Development server. |
| `npm run build` / `npm start` | Production build and server. |
| `npm run lint` / `npm run typecheck` | ESLint and TypeScript checks. |
| `npm run db:migrate` | Apply migrations in development and regenerate the client. |
| `npm run db:deploy` | Apply migrations without prompts (production). |
| `npm run db:seed` | **Wipe** the application tables and load demo data. |
| `npm run db:reset` | Drop all data and re-run every migration. Prisma 7 does not seed here; run `db:seed` afterwards. |
| `npm run db:studio` | Browse the data in Prisma Studio. |

## Running in production

1. Provision PostgreSQL and set the same environment variables as in development:
   - Set `NEXT_PUBLIC_APP_URL` to the public HTTPS URL.
   - Use a new `SESSION_SECRET`.
   - Leave `SEED_PASSWORD` unset.
2. Apply migrations and build:

   ```bash
   npm ci
   npm run db:deploy
   npm run build
   npm start
   ```

3. Serve the app over HTTPS. Session cookies are `Secure` in production, and the app sends HSTS.
4. Do not run `db:seed` against production data. The seed refuses to run when `NODE_ENV=production`.

Server errors are written to stdout as one JSON line each, by `src/instrumentation.ts`. The line includes the error digest that the error page shows to the user. Cookies, query strings and request bodies are never logged.

### Database timezone

The app stores every instant as UTC. Its database connection always runs in UTC, so the PostgreSQL server's own `TimeZone` setting does not matter. The shop's local time (Asia/Jakarta) is applied only when times are displayed and when business hours are computed.

## Project layout

| Path | Contents |
|---|---|
| `src/app` | Routes for the public site, `(auth)`, `account`, `admin` and `barber`. |
| `src/server` | Server-only code: database client, auth and sessions, queries, Server Actions, and the service layer with all business rules. |
| `src/components` | UI, grouped by area. |
| `src/lib` | Validation schemas, formatting, and time utilities. |
| `prisma` | Schema, migrations (including the hand-written overlap constraint) and the seed. |

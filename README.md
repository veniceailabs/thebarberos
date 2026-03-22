# Barber OS Platform

Barber-first booking and operations platform for modern barbershops.

## Stack

- Next.js 16 (App Router), React 19, TypeScript, Tailwind
- PostgreSQL + Prisma
- BullMQ + Redis (Seedling jobs)

## Run Locally

1. Copy `.env.example` to `.env` and set `DATABASE_URL` (and `REDIS_URL` if running workers).
2. Generate Prisma client:

```bash
npm run db:generate
```

3. Push schema to database:

```bash
npm run db:push
```

4. Seed barbers, working hours, and services:

```bash
npm run db:seed
```

5. Start app:

```bash
npm run dev
```

6. Optional: run Seedling worker in a second terminal:

```bash
npm run worker
```

7. Branding asset:

- Replace `/public/hom-logo.svg` if you want to swap in shop-specific branding.

## Phase 2 Booking Brain

- 1-hour lead time rule (server-enforced)
- 15-minute buffer logic (server-enforced)
- J-curve slot ranking to minimize dead gaps
- DB-backed barber hours + appointment conflict checks
- Appointment create API writes Client + Appointment history
- Owner-managed dashboard CRUD for Barbers and Clients
- Custom per-barber commission formula + payout preview API

## Key APIs

- `GET /api/barbers`
- `GET /api/availability?barberId=<slug>&serviceId=<id>&date=YYYY-MM-DD`
- `GET/POST /api/admin/barbers`
- `PATCH /api/admin/barbers/[slug]`
- `GET/POST /api/admin/clients`
- `POST /api/admin/commission/preview`
- `POST /api/policy/accept`
- `POST /api/appointments`
- `POST /api/intake`

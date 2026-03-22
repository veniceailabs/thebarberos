# Barber OS Platform Technical White Paper (Code-Accurate)

Date: 2026-02-13  
Repo: `/Users/DRA/Desktop/House of Masters (Barbershop) App`  
Production: https://thebarberos.vercel.app

This document describes what the code **currently implements** (not aspirational scope), where it lives in the repository, and what remains as scaffolding/stubs.

## 1) Product Summary

This platform is a Next.js App Router application that provides:

- A luxury-themed booking frontend with a 3-step flow: **Service -> Time -> Policy -> Checkout (stub)**.
- A server-enforced **Booking Brain**: 1-hour lead time + 15-minute buffer + J-curve availability ranking.
- A Postgres/Prisma “source of truth” for barbers/clients/services/appointments and related operational objects.
- An admin/dashboard area for managing barbers, clients, commissions, stations, proctor HUD, and a Boardroom reschedule workflow.
- A background job “Seedling” worker (BullMQ + Redis) for automations (SMS, waitlist notifications, late enforcement, growth loops).
- A multi-tenant “skin” layer (shop theme + logo + scoped data) intended to be reused across barbershop tenants.

## 2) Stack

- Web: Next.js 16 App Router, React 19, TypeScript
- Styling: Tailwind v4 + CSS variables (“Obsidian / Gold / White”)
- DB: PostgreSQL via Prisma (client generated on install)
- Jobs: BullMQ + Redis
- Comms: Twilio (SMS) integrated in worker (requires env)
- Deploy: Vercel (CLI-based deployments)

Key files:

- App entry: `/Users/DRA/Desktop/House of Masters (Barbershop) App/src/app`
- Prisma schema: `/Users/DRA/Desktop/House of Masters (Barbershop) App/prisma/schema.prisma`
- Seed data: `/Users/DRA/Desktop/House of Masters (Barbershop) App/prisma/seed.ts`
- Seedling worker: `/Users/DRA/Desktop/House of Masters (Barbershop) App/scripts/seedling-worker.ts`

## 3) Visual System / Branding

- Palette and theming are implemented using CSS variables:
  - `/Users/DRA/Desktop/House of Masters (Barbershop) App/src/app/globals.css`
- Font pairing:
  - Fraunces for headings, Manrope for body:
  - `/Users/DRA/Desktop/House of Masters (Barbershop) App/src/app/layout.tsx`
- Logo integration:
  - `/Users/DRA/Desktop/House of Masters (Barbershop) App/src/components/BrandLogo.tsx`
  - Uses tenant skin logo URL if provided, fallback `/hom-logo.png`.
- Tenant skin provider:
  - `/Users/DRA/Desktop/House of Masters (Barbershop) App/src/components/TenantSkinProvider.tsx`

### Multi-tenant Skin (Colors/Logo)

- Public endpoint for theme lookup:
  - `GET /api/public/shop-theme?shop=<slug>`
  - `/Users/DRA/Desktop/House of Masters (Barbershop) App/src/app/api/public/shop-theme/route.ts`
- Runtime theme injection:
  - Provider sets `--obsidian`, `--master-gold`, `--crisp-white` at runtime.
- Tenant selection mechanism:
  - Query param `?shop=<slug>` or headers (`x-shop`, `x-tenant`).
  - Resolver: `/Users/DRA/Desktop/House of Masters (Barbershop) App/src/lib/tenant.ts`

## 4) Booking Frontend (Client Side)

### Home / Service Menu

- Landing page with service selection:
  - `/Users/DRA/Desktop/House of Masters (Barbershop) App/src/app/page.tsx`
  - Component: `/Users/DRA/Desktop/House of Masters (Barbershop) App/src/components/ServiceSelection.tsx`
- Services are driven by a JSON catalog validated by JSON Schema:
  - Catalog: `/Users/DRA/Desktop/House of Masters (Barbershop) App/src/data/services.json`
  - Schema: `/Users/DRA/Desktop/House of Masters (Barbershop) App/src/data/services.schema.json`
  - Validation loader: `/Users/DRA/Desktop/House of Masters (Barbershop) App/src/lib/services.ts`

### “Live Seat” Indicator

- Badge component polls seat availability:
  - `/Users/DRA/Desktop/House of Masters (Barbershop) App/src/components/LiveSeatBadge.tsx`
- API:
  - `GET /api/live-seat`
  - `/Users/DRA/Desktop/House of Masters (Barbershop) App/src/app/api/live-seat/route.ts`

### Time Selection

- Page: `/Users/DRA/Desktop/House of Masters (Barbershop) App/src/app/book/time/page.tsx`
- Component: `/Users/DRA/Desktop/House of Masters (Barbershop) App/src/components/TimeSelection.tsx`
- Barber list comes from DB:
  - `GET /api/barbers`
  - `/Users/DRA/Desktop/House of Masters (Barbershop) App/src/app/api/barbers/route.ts`
- Availability comes from Booking Brain:
  - `GET /api/availability?barberId=<slug>&serviceId=<id>&date=YYYY-MM-DD`
  - `/Users/DRA/Desktop/House of Masters (Barbershop) App/src/app/api/availability/route.ts`

### Strict Policy Gate (Server-Enforced)

- Modal UI:
  - `/Users/DRA/Desktop/House of Masters (Barbershop) App/src/components/StrictPolicyModal.tsx`
  - `/Users/DRA/Desktop/House of Masters (Barbershop) App/src/components/Modal.tsx`
- Policy accept API sets a signed httpOnly cookie:
  - `POST /api/policy/accept`
  - `/Users/DRA/Desktop/House of Masters (Barbershop) App/src/app/api/policy/accept/route.ts`
- Signing/verifying logic:
  - `/Users/DRA/Desktop/House of Masters (Barbershop) App/src/lib/policy.ts`
- Policy page:
  - `/Users/DRA/Desktop/House of Masters (Barbershop) App/src/app/book/policy/page.tsx`
  - Gate component: `/Users/DRA/Desktop/House of Masters (Barbershop) App/src/components/PolicyGate.tsx`

### Checkout (Phase-2 Stub + Appointment Create)

- Checkout page shows service/barber/time and writes to DB:
  - `/Users/DRA/Desktop/House of Masters (Barbershop) App/src/app/book/checkout/page.tsx`
  - `/Users/DRA/Desktop/House of Masters (Barbershop) App/src/components/CheckoutConfirm.tsx`
- Appointment create API:
  - `POST /api/appointments`
  - `/Users/DRA/Desktop/House of Masters (Barbershop) App/src/app/api/appointments/route.ts`

Behavior:

- Re-validates strict policy cookie server-side.
- Re-enforces 1-hour rule server-side.
- Performs overlap/conflict check server-side.
- Upserts/creates `Client` and creates `Appointment`.
- Initializes `Client.theUsualServiceId` if empty.

## 5) Booking Brain (Server Side)

### Rules Implemented

- **1-hour minimum lead time** (hard coded).
- **15-minute buffer** added to booking blocks (service + buffer).
- **J-curve slot ranking**: scores candidate start times to minimize “dead gaps” and prefers stacking adjacent to appointment boundaries.

Key files:

- Configuration: `/Users/DRA/Desktop/House of Masters (Barbershop) App/src/lib/booking/config.ts`
- Time helpers: `/Users/DRA/Desktop/House of Masters (Barbershop) App/src/lib/booking/time.ts`
- Types: `/Users/DRA/Desktop/House of Masters (Barbershop) App/src/lib/booking/types.ts`
- DB access: `/Users/DRA/Desktop/House of Masters (Barbershop) App/src/lib/booking/db.ts`
- Algorithm: `/Users/DRA/Desktop/House of Masters (Barbershop) App/src/lib/booking/jcurve.ts`

DB-backed availability:

- Barber working hours: `WorkingHour` table.
- Busy intervals: from `Appointment` records.

## 6) Database (Prisma) Source of Truth

Schema:

- `/Users/DRA/Desktop/House of Masters (Barbershop) App/prisma/schema.prisma`

Seed:

- `/Users/DRA/Desktop/House of Masters (Barbershop) App/prisma/seed.ts`
- Seeds default `Shop` tenant slug `house-of-masters`, barbers, working hours, and services (from `services.json`).

Core entities:

- `Shop` (multi-tenant skin + data scope)
- `Barber` (commission formula JSON, proctor flag, streak)
- `Client` (VIP flag, late count, “The Usual”, preferences JSON)
- `Service` (duration, price, deposit, buffer)
- `Appointment` (status, station, reschedule offers)
- `WaitlistEntry` (notifiedAt, status)
- `Station` (health/maintenance)
- `Transaction` (revenue, forfeits, product sales)
- `Membership` (tier/status)
- `CalendarAccount` (sync scaffolding)
- `PortfolioAsset` (client cut gallery)
- `RescheduleOffer` (Boardroom handoff workflow)

## 7) Admin/Dashboard Features

Dashboard landing:

- `/Users/DRA/Desktop/House of Masters (Barbershop) App/src/app/dashboard/page.tsx`

### Barbers CRUD + Commission Preview

- UI: `/Users/DRA/Desktop/House of Masters (Barbershop) App/src/components/admin/BarbersAdmin.tsx`
- API:
  - `GET/POST /api/admin/barbers`
  - `PATCH /api/admin/barbers/[slug]`
  - `/Users/DRA/Desktop/House of Masters (Barbershop) App/src/app/api/admin/barbers/route.ts`
  - `/Users/DRA/Desktop/House of Masters (Barbershop) App/src/app/api/admin/barbers/[slug]/route.ts`
- Commission math:
  - Formula definition + calculator:
  - `/Users/DRA/Desktop/House of Masters (Barbershop) App/src/lib/commission/formula.ts`
- Commission preview endpoint:
  - `POST /api/admin/commission/preview`
  - `/Users/DRA/Desktop/House of Masters (Barbershop) App/src/app/api/admin/commission/preview/route.ts`

### Clients CRUD

- UI: `/Users/DRA/Desktop/House of Masters (Barbershop) App/src/components/admin/ClientsAdmin.tsx`
- API:
  - `GET/POST /api/admin/clients`
  - `/Users/DRA/Desktop/House of Masters (Barbershop) App/src/app/api/admin/clients/route.ts`

### Station Health

- UI: `/Users/DRA/Desktop/House of Masters (Barbershop) App/src/components/admin/StationsAdmin.tsx`
- Page: `/Users/DRA/Desktop/House of Masters (Barbershop) App/src/app/dashboard/stations/page.tsx`
- API:
  - `GET/POST /api/admin/stations`
  - `/Users/DRA/Desktop/House of Masters (Barbershop) App/src/app/api/admin/stations/route.ts`

### Proctor Mode (HUD)

- Page: `/Users/DRA/Desktop/House of Masters (Barbershop) App/src/app/dashboard/proctor/page.tsx`
- API:
  - `GET /api/dashboard/proctor`
  - `/Users/DRA/Desktop/House of Masters (Barbershop) App/src/app/api/dashboard/proctor/route.ts`
- Metrics logic:
  - `/Users/DRA/Desktop/House of Masters (Barbershop) App/src/lib/dashboard/metrics.ts`

### Ops Hub (Daily Pulse + controls)

- Component: `/Users/DRA/Desktop/House of Masters (Barbershop) App/src/components/dashboard/OpsHub.tsx`
- Daily Pulse API:
  - `GET /api/dashboard/daily-pulse`
  - `/Users/DRA/Desktop/House of Masters (Barbershop) App/src/app/api/dashboard/daily-pulse/route.ts`
- Fire Streak API:
  - `GET /api/dashboard/fire-streak`
  - `/Users/DRA/Desktop/House of Masters (Barbershop) App/src/app/api/dashboard/fire-streak/route.ts`
- Mass text queue trigger:
  - `POST /api/dashboard/mass-text`
  - `/Users/DRA/Desktop/House of Masters (Barbershop) App/src/app/api/dashboard/mass-text/route.ts`
- Late enforcement sweep queue trigger:
  - `POST /api/ops/late-enforcement`
  - `/Users/DRA/Desktop/House of Masters (Barbershop) App/src/app/api/ops/late-enforcement/route.ts`

## 8) Boardroom Reschedule Workflow (Client Approval + Preference Handoff)

Goal implemented:

- Staff proposes a barber-to-barber reschedule (“handoff”) for a specific appointment.
- System SMS-es client a link to **Accept** or **Decline**.
- If accepted:
  - Appointment is reassigned to new barber/time.
  - Client preferences + notes are appended to appointment notes (handoff context).

UI:

- Boardroom page:
  - `/Users/DRA/Desktop/House of Masters (Barbershop) App/src/app/dashboard/boardroom/page.tsx`
- Boardroom reschedule component:
  - `/Users/DRA/Desktop/House of Masters (Barbershop) App/src/components/dashboard/BoardroomReschedule.tsx`

APIs:

- List upcoming appointments for boardroom selection:
  - `GET /api/ops/boardroom/appointments`
  - `/Users/DRA/Desktop/House of Masters (Barbershop) App/src/app/api/ops/boardroom/appointments/route.ts`
- Create offer + send client SMS:
  - `POST /api/ops/boardroom/reschedule`
  - `/Users/DRA/Desktop/House of Masters (Barbershop) App/src/app/api/ops/boardroom/reschedule/route.ts`
- Client accept link:
  - `GET /api/ops/boardroom/offer/[id]/accept?token=...`
  - `/Users/DRA/Desktop/House of Masters (Barbershop) App/src/app/api/ops/boardroom/offer/[id]/accept/route.ts`
- Client reject link:
  - `GET /api/ops/boardroom/offer/[id]/reject?token=...`
  - `/Users/DRA/Desktop/House of Masters (Barbershop) App/src/app/api/ops/boardroom/offer/[id]/reject/route.ts`

Data model:

- `RescheduleOffer` in Prisma schema stores:
  - from/to barber, proposed time, status, expiry, token, and a JSON snapshot of preferences.

## 9) Seedlings (Background Jobs / Automation Engine)

Queue wiring:

- BullMQ queue: `/Users/DRA/Desktop/House of Masters (Barbershop) App/src/lib/seedlings/queue.ts`
- Controller: `/Users/DRA/Desktop/House of Masters (Barbershop) App/src/lib/seedlings/controller.ts`
- Job types: `/Users/DRA/Desktop/House of Masters (Barbershop) App/src/lib/seedlings/types.ts`
- Worker process:
  - `npm run worker`
  - `/Users/DRA/Desktop/House of Masters (Barbershop) App/scripts/seedling-worker.ts`

Implemented behaviors in worker:

- `sms.send`: Twilio SMS send (requires env).
- `waitlist.notifyTop3`: finds top 3 waitlist entries and SMS-es them; marks as `NOTIFIED`.
- `late.enforce`: marks late appointments as `LATE_FORFEIT`, increments `Client.lateCount`, creates a forfeited-funds transaction, sends SMS, triggers waitlist notify.
- `mass-text.day`: SMS all clients booked for the day.
- `review.harvest`: sends review request to recently completed clients (simple window logic).
- `rebook.harvest`: targets clients with no appointment in 4 weeks and sends rebook SMS.
- `product.reup`: targets product sales older than ~45 days and sends “re-up” SMS.
- `intake.vipFlag`: computes client spend in last 12 months and updates `Client.isVIP` for spend >= $500/yr (assumes cents).

Intake API:

- `POST /api/intake` persists/updates client preferences (DB) and enqueues intake jobs.
- `/Users/DRA/Desktop/House of Masters (Barbershop) App/src/app/api/intake/route.ts`

## 10) Client Portal (“Skin for client profiles”)

Current implementation:

- `/Users/DRA/Desktop/House of Masters (Barbershop) App/src/app/client/portal/page.tsx`
- Shows:
  - client history (appointments)
  - “The Usual” quick link (if set)

One-tap “The Usual” helper endpoint:

- `GET /api/clients/[id]/usual`
- `/Users/DRA/Desktop/House of Masters (Barbershop) App/src/app/api/clients/[id]/usual/route.ts`

## 11) Accounting Export (QuickBooks Prep)

Implemented as a CSV export endpoint (QuickBooks API integration is not implemented yet):

- `GET /api/accounting/quickbooks/export?dateFrom=YYYY-MM-DD&dateTo=YYYY-MM-DD`
- `/Users/DRA/Desktop/House of Masters (Barbershop) App/src/app/api/accounting/quickbooks/export/route.ts`

## 12) Calendar Sync (Scaffold)

Calendar account storage exists:

- `CalendarAccount` model in Prisma schema.
- API endpoint exists to create/update a record:
  - `GET/POST /api/admin/calendar-sync`
  - `/Users/DRA/Desktop/House of Masters (Barbershop) App/src/app/api/admin/calendar-sync/route.ts`

Important:

- True 2-way Google Calendar sync is not implemented yet.
- Seedling jobs exist as stubs: `calendar.sync.pull`, `calendar.sync.push`.

## 13) What’s Not Implemented Yet (Gaps / Stubs)

These are called out explicitly to avoid confusing scaffolding with production-ready features:

- Payments:
  - Stripe deposits, no-show charging, Stripe Connect split payouts: **not implemented** (only transaction placeholders exist).
- True real-time updates:
  - WebSockets/Ably: **not implemented** (Live Seat is polling; no realtime channel).
- FullSlate migrator:
  - Trigger endpoint exists, but actual CSV import/scrape is **not implemented**.
- Kiosk mode UX:
  - Intake endpoint supports kiosk source, but kiosk UI is **not implemented**.
- Inventory POS:
  - Product sales exist as `TransactionType.PRODUCT_SALE` but POS UI is **not implemented**.
- Terms/Policy enforcement at payment:
  - Strict policy gate is implemented; payment capture based on it is **not implemented**.
- Tenant isolation completeness:
  - Shop scoping is implemented in several core endpoints (barbers/services/appointments/admin barbers/clients), but not yet enforced consistently across every endpoint/model.

## 14) Environment Variables (Required for Full Operation)

See `.env.example`:

- `/Users/DRA/Desktop/House of Masters (Barbershop) App/.env.example`

Key:

- `DATABASE_URL` (required for any DB-backed features)
- `POLICY_COOKIE_SECRET` (required for strict policy cookie signing)
- `REDIS_URL` (required for Seedling worker / BullMQ jobs)
- Twilio SMS:
  - `TWILIO_ACCOUNT_SID`
  - `TWILIO_AUTH_TOKEN`
  - `TWILIO_FROM_NUMBER`

## 15) Deployment

- Vercel deploy is done via CLI and uses `postinstall` to ensure Prisma client matches schema:
  - `/Users/DRA/Desktop/House of Masters (Barbershop) App/package.json`

## 16) Suggested “Gemini Improvement Prompts”

If you want Gemini to propose upgrades without hallucinating what exists, ask it to:

1. Review **Booking Brain** scoring and propose improvements with edge cases:
   - 15-min increments, buffer handling, VIP reserved slots, minimizing fragmentation across multiple services.
2. Propose a consistent **tenant isolation** strategy:
   - enforce `shopId` constraints everywhere; add composite unique constraints (e.g., `Shop.slug + Barber.slug`).
3. Provide a Stripe Connect design:
   - deposit capture, forfeits/no-show fees, commission splits, reconciliation into `Transaction`.
4. Propose a realtime architecture:
   - Ably/Pusher vs Next.js websockets; seat availability broadcast; boardroom event feed.
5. Suggest a secure auth model:
   - NextAuth roles (owner/barber/client), RLS policy equivalents if moving to Supabase, audit logs.

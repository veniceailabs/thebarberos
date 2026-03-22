import Link from "next/link";
import { DateTime } from "luxon";

import { BookingActions } from "@/components/dashboard/BookingActions";
import { GapBroadcastButton } from "@/components/dashboard/GapBroadcastButton";
import { OpsHub } from "@/components/dashboard/OpsHub";
import { MarketingActions } from "@/components/dashboard/MarketingActions";
import { ShopSettingsForm } from "@/components/dashboard/ShopSettingsForm";
import { dailyPulse, liveSeatStatus, proctorHud } from "@/lib/dashboard/metrics";
import { resolveDashboardShop } from "@/lib/dashboard/shop-context";
import { prisma } from "@/lib/prisma";
import { buildClientSnapshot, parseAppointmentNotes } from "@/lib/revenue-engine";
import { coercePolicySettings } from "@/lib/tenant";

export const dynamic = "force-dynamic";

function money(cents: number) {
  return new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(
    cents / 100,
  );
}

function pct(value: number) {
  return `${Number(value.toFixed(1))}%`;
}

function chattyDate(iso: string | null | undefined) {
  if (!iso) return "N/A";
  return DateTime.fromISO(iso).toFormat("MMM d");
}

export default async function DashboardPage() {
  const { shop } = await resolveDashboardShop();
  if (!shop) {
    return (
      <div className="space-y-6">
        <section className="rounded-3xl border border-crisp-white/10 bg-crisp-white/5 p-6">
          <div className="text-xs uppercase tracking-[0.24em] text-master-gold">
            Operator Dashboard
          </div>
          <h2 className="mt-2 text-3xl">Shop data is offline</h2>
          <p className="mt-3 max-w-2xl text-sm leading-6 text-crisp-white/70">
            The dashboard shell is live, but this deployment does not have a database connection
            configured yet, so the operator metrics cannot load. Set `DATABASE_URL` on the Vercel
            project to activate live barber data, bookings, waitlist, and revenue actions.
          </p>
          <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-3">
            {[
              ["Current state", "Shell loaded"],
              ["Live data", "Disconnected"],
              ["Next step", "Connect DATABASE_URL"],
            ].map(([label, value]) => (
              <div key={label} className="rounded-2xl border border-crisp-white/10 bg-obsidian/70 p-4">
                <div className="text-xs uppercase tracking-[0.18em] text-crisp-white/45">{label}</div>
                <div className="mt-2 text-lg text-crisp-white">{value}</div>
              </div>
            ))}
          </div>
        </section>
      </div>
    );
  }
  const shopId = shop?.id ?? null;
  const now = DateTime.now();
  const dayStart = now.startOf("day").toJSDate();
  const dayEnd = now.endOf("day").toJSDate();
  const weekEnd = now.plus({ days: 7 }).endOf("day").toJSDate();

  const [pulse, live, hud, barbers, appointments, waitlistEntries, clients, productSales] =
    await Promise.all([
      dailyPulse(undefined, shopId),
      liveSeatStatus(undefined, shopId),
      proctorHud(undefined, shopId),
      prisma.barber.findMany({
        where: { isActive: true, shopId: shopId ?? undefined },
        orderBy: { name: "asc" },
        include: {
          appointments: {
            where: { startAt: { gte: dayStart, lte: weekEnd } },
            orderBy: { startAt: "asc" },
            include: { client: true, service: true },
          },
        },
      }),
      prisma.appointment.findMany({
        where: {
          shopId: shopId ?? undefined,
          startAt: { gte: dayStart, lte: dayEnd },
        },
        orderBy: { startAt: "asc" },
        include: {
          client: { select: { name: true, phone: true } },
          barber: { select: { name: true, slug: true } },
          service: { select: { name: true } },
        },
      }),
      prisma.waitlistEntry.findMany({
        where: shopId
          ? {
              status: "ACTIVE",
              OR: [
                { barber: { shopId } },
                { service: { shopId } },
                { client: { shopId } },
              ],
            }
          : { status: "ACTIVE" },
        orderBy: { createdAt: "asc" },
        take: 12,
        include: {
          client: true,
          barber: true,
          service: true,
        },
      }),
      prisma.client.findMany({
        where: { shopId: shopId ?? undefined },
        orderBy: { updatedAt: "desc" },
        take: 8,
        include: {
          appointments: {
            orderBy: { startAt: "desc" },
            take: 10,
            include: { barber: true, service: true },
          },
        },
      }),
      prisma.transaction.findMany({
        where: {
          type: "PRODUCT_SALE",
          ...(shopId
            ? {
                appointment: {
                  shopId,
                },
              }
            : {}),
        },
        orderBy: { createdAt: "desc" },
        take: 6,
        include: {
          appointment: {
            include: {
              client: true,
              barber: true,
              service: true,
            },
          },
        },
      }),
    ]);

  const overview = {
    revenueToday: pulse.revenueCents,
    clientsServed: pulse.completed,
    avgTicketCents:
      pulse.completed > 0 ? Math.round(pulse.revenueCents / pulse.completed) : 0,
    rebookRate:
      hud.performance.length > 0
        ? Number(
            (
              hud.performance.reduce((sum, row) => sum + row.rebookRate, 0) /
              hud.performance.length
            ).toFixed(1),
          )
        : 0,
    noShowRate:
      pulse.booked > 0 ? Number(((pulse.noShows / pulse.booked) * 100).toFixed(1)) : 0,
    openSeats: live.openSeats,
    activeBarbers: live.activeBarbers,
  };

  const chairRows = barbers.map((barber, index) => {
    const current = barber.appointments.find((appt) => {
      const start = appt.startAt.getTime();
      const end = appt.endAt.getTime();
      return start <= now.toMillis() && end > now.toMillis();
    });
    const next = barber.appointments.find((appt) => appt.startAt.getTime() > now.toMillis());
    const gapStart = current ? current.endAt : now.toJSDate();
    const gapEnd = next?.startAt ?? DateTime.fromJSDate(gapStart).plus({ minutes: 45 }).toJSDate();
    const open = !current;
    return {
      index: index + 1,
      barberId: barber.id,
      barberName: barber.name,
      status: current ? "Occupied" : "Open",
      detail: current
        ? `${current.client.name ?? "Client"} • ${current.service.name} • ends ${DateTime.fromJSDate(
            current.endAt,
          ).toFormat("h:mm a")}`
        : next
          ? `Next: ${DateTime.fromJSDate(next.startAt).toFormat("h:mm a")}`
          : "Open rest of day",
      gapStart: gapStart.toISOString(),
      gapEnd: gapEnd.toISOString(),
      fillServiceId: next?.service.id ?? null,
      fillLabel: open && next ? "Fill Gap" : open ? "Open Chair" : "Occupied",
    };
  });

  const clientRows = clients.map((client) => {
    const snapshot = buildClientSnapshot({ client, appointments: client.appointments });
    const lifetimeValue = client.appointments.reduce((sum, appt) => {
      const notes = parseAppointmentNotes(appt.notes);
      const upsellTotal =
        notes && Array.isArray(notes.upsells)
          ? notes.upsells.reduce(
              (inner, upsell) => inner + Number((upsell as { priceCents?: number }).priceCents ?? 0),
              0,
            )
          : 0;
      return sum + appt.service.priceCents + upsellTotal;
    }, 0);
    return {
      id: client.id,
      name: client.name ?? "Unnamed",
      phone: client.phone ?? null,
      preferredService: snapshot.preferredServiceName ?? "Not set",
      preferredBarber: snapshot.preferredBarberName ?? "Not set",
      lastVisit: snapshot.lastVisitIso,
      dueIn: snapshot.daysSinceLastVisit,
      lifetimeValue,
      usualServiceId: client.theUsualServiceId,
    };
  });

  const topUpsell = productSales[0] ?? null;

  return (
    <div className="space-y-8">
      <section id="overview" className="space-y-6">
        <div className="grid grid-cols-1 gap-4 xl:grid-cols-[1.2fr_0.8fr]">
          <div className="rounded-3xl border border-crisp-white/10 bg-crisp-white/5 p-6 shadow-[0_20px_60px_rgba(0,0,0,0.25)]">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="text-xs uppercase tracking-[0.24em] text-master-gold">
                  Today at {shop?.name ?? "the shop"}
                </div>
                <h2 className="mt-2 text-3xl">Operator Overview</h2>
                <p className="mt-2 max-w-2xl text-sm leading-6 text-crisp-white/70">
                  This is the daily control room for chair flow, booking recovery, rebooking, and
                  revenue growth. The UI keeps the barber skin, but the behavior is shop-aware.
                </p>
              </div>
              <div className="rounded-2xl border border-master-gold/20 bg-master-gold/10 px-4 py-3 text-right">
                <div className="text-[11px] uppercase tracking-[0.2em] text-master-gold">
                  Live Seat
                </div>
                <div className="mt-1 text-lg text-crisp-white">
                  {live.openSeats} open / {live.activeBarbers} chairs
                </div>
                <div className="text-xs text-crisp-white/55">
                  {live.occupiedSeats} occupied right now
                </div>
              </div>
            </div>

            <div className="mt-6 grid grid-cols-2 gap-3 lg:grid-cols-5">
              {[
                ["Revenue Today", money(overview.revenueToday)],
                ["Clients Served", String(overview.clientsServed)],
                ["Avg Ticket", money(overview.avgTicketCents)],
                ["Rebook Rate", pct(overview.rebookRate)],
                ["No-Show %", pct(overview.noShowRate)],
              ].map(([label, value]) => (
                <div
                  key={label}
                  className="rounded-2xl border border-crisp-white/10 bg-obsidian/60 p-4"
                >
                  <div className="text-xs uppercase tracking-[0.18em] text-crisp-white/45">
                    {label}
                  </div>
                  <div className="mt-2 text-xl text-crisp-white">{value}</div>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-3xl border border-crisp-white/10 bg-crisp-white/5 p-6">
            <div className="text-xs uppercase tracking-[0.24em] text-master-gold">
              System Suggestions
            </div>
            <div className="mt-4 space-y-3 text-sm">
              <div className="rounded-2xl border border-crisp-white/10 bg-obsidian/70 p-4">
                <div className="font-semibold text-crisp-white">
                  {overview.openSeats > 0 ? `${overview.openSeats} chair(s) open` : "All chairs busy"}
                </div>
                <div className="mt-1 text-crisp-white/65">
                  {overview.openSeats > 0
                    ? "Broadcast the waitlist and fill the next opening."
                    : "No gap to fill right now."}
                </div>
              </div>
              <div className="rounded-2xl border border-crisp-white/10 bg-obsidian/70 p-4">
                <div className="font-semibold text-crisp-white">
                  {pulse.noShows > 0 ? `${pulse.noShows} missed seat(s)` : "No missed seats today"}
                </div>
                <div className="mt-1 text-crisp-white/65">
                  {pulse.noShows > 0
                    ? "Run recovery on the bookings panel and trigger the waitlist."
                    : "No-show recovery is clean so far."}
                </div>
              </div>
              <div className="rounded-2xl border border-crisp-white/10 bg-obsidian/70 p-4">
                <div className="font-semibold text-crisp-white">
                  {topUpsell ? "Product revenue active" : "Product revenue quiet"}
                </div>
                <div className="mt-1 text-crisp-white/65">
                  {topUpsell
                    ? `${topUpsell.appointment?.client.name ?? "A client"} picked up a product sale.`
                    : "No product sales recorded in the last snapshot."}
                </div>
              </div>
            </div>
          </div>
        </div>
        <OpsHub initialPulse={pulse} initialLive={live} initialFireRows={[]} />
      </section>

      <section id="chair-flow" className="rounded-3xl border border-crisp-white/10 bg-crisp-white/5 p-6">
        <div className="flex items-center justify-between gap-3">
          <div>
            <div className="text-xs uppercase tracking-[0.24em] text-master-gold">Chair Flow</div>
            <h3 className="mt-1 text-2xl">Live chair status grid</h3>
            <p className="mt-1 text-sm text-crisp-white/65">
              This is the gap-filling view. Open seats can be broadcast instantly to the waitlist.
            </p>
          </div>
        </div>
        <div className="mt-5 grid grid-cols-1 gap-3 xl:grid-cols-2">
          {chairRows.map((row) => (
            <div
              key={row.barberId}
              className="rounded-2xl border border-crisp-white/10 bg-obsidian/70 p-4"
            >
              <div className="flex items-center justify-between gap-3">
                <div>
                  <div className="text-xs uppercase tracking-[0.18em] text-crisp-white/45">
                    Chair {row.index}
                  </div>
                  <div className="mt-1 text-lg text-crisp-white">{row.barberName}</div>
                </div>
                <div className="rounded-full border border-crisp-white/10 px-3 py-1 text-xs text-crisp-white/70">
                  {row.status}
                </div>
              </div>
              <div className="mt-2 text-sm text-crisp-white/65">{row.detail}</div>
              <div className="mt-4">
                <GapBroadcastButton
                  barberId={row.barberId}
                  serviceId={row.fillServiceId}
                  windowStartIso={row.gapStart}
                  windowEndIso={row.gapEnd}
                  label={row.fillLabel}
                />
              </div>
            </div>
          ))}
        </div>
      </section>

      <section id="bookings" className="rounded-3xl border border-crisp-white/10 bg-crisp-white/5 p-6">
        <div className="flex items-center justify-between gap-3">
          <div>
            <div className="text-xs uppercase tracking-[0.24em] text-master-gold">Bookings</div>
            <h3 className="mt-1 text-2xl">Control center</h3>
            <p className="mt-1 text-sm text-crisp-white/65">
              Check clients in, move them into the chair, or trigger a recovery loop when they miss.
            </p>
          </div>
          <Link
            href="/dashboard/boardroom"
            className="rounded-full border border-master-gold/30 bg-master-gold/10 px-4 py-2 text-sm text-master-gold"
          >
            Open Boardroom
          </Link>
        </div>
        <div className="mt-5 space-y-3">
          {appointments.length === 0 ? (
            <div className="rounded-2xl border border-crisp-white/10 bg-obsidian/70 p-4 text-sm text-crisp-white/60">
              No bookings today.
            </div>
          ) : (
            appointments.map((appt) => (
              <div
                key={appt.id}
                className="rounded-2xl border border-crisp-white/10 bg-obsidian/70 p-4"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="text-lg text-crisp-white">
                      {DateTime.fromJSDate(appt.startAt).toFormat("h:mm a")} •{" "}
                      {appt.client.name ?? "Client"}
                    </div>
                    <div className="mt-1 text-sm text-crisp-white/65">
                      {appt.service.name} • {appt.barber.name} • {appt.status}
                    </div>
                  </div>
                </div>
                <div className="mt-3">
                  <BookingActions appointmentId={appt.id} />
                </div>
              </div>
            ))
          )}
        </div>
      </section>

      <section id="clients" className="rounded-3xl border border-crisp-white/10 bg-crisp-white/5 p-6">
        <div className="flex items-center justify-between gap-3">
          <div>
            <div className="text-xs uppercase tracking-[0.24em] text-master-gold">Clients</div>
            <h3 className="mt-1 text-2xl">Client memory system</h3>
            <p className="mt-1 text-sm text-crisp-white/65">
              The operator view surfaces preferred service, barber, visit cycle, and lifetime value.
            </p>
          </div>
          <Link
            href="/dashboard/clients"
            className="rounded-full border border-crisp-white/10 bg-crisp-white/5 px-4 py-2 text-sm text-crisp-white/80"
          >
            Open Client Admin
          </Link>
        </div>
        <div className="mt-5 grid grid-cols-1 gap-3 lg:grid-cols-2">
          {clientRows.map((client) => (
            <div
              key={client.id}
              className="rounded-2xl border border-crisp-white/10 bg-obsidian/70 p-4"
            >
              <div className="flex items-center justify-between gap-3">
                <div>
                  <div className="text-lg text-crisp-white">{client.name}</div>
                  <div className="text-sm text-crisp-white/65">{client.phone ?? "No phone"}</div>
                </div>
                <div className="text-right text-xs text-crisp-white/55">
                  <div>{money(client.lifetimeValue)} LTV</div>
                  <div>{client.dueIn !== null ? `${client.dueIn} days since visit` : "New client"}</div>
                </div>
              </div>
              <div className="mt-3 grid grid-cols-1 gap-2 text-sm text-crisp-white/72 sm:grid-cols-2">
                <div>Preferred: {client.preferredService}</div>
                <div>Barber: {client.preferredBarber}</div>
                <div>Last visit: {chattyDate(client.lastVisit)}</div>
                <div>
                  <Link
                    href={client.usualServiceId ? `/book/time?serviceId=${encodeURIComponent(client.usualServiceId)}` : "/dashboard/clients"}
                    className="text-master-gold"
                  >
                    Book the usual
                  </Link>
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>

      <section
        id="revenue-engine"
        className="rounded-3xl border border-crisp-white/10 bg-crisp-white/5 p-6"
      >
        <div className="flex items-center justify-between gap-3">
          <div>
            <div className="text-xs uppercase tracking-[0.24em] text-master-gold">Revenue Engine</div>
            <h3 className="mt-1 text-2xl">Money screen</h3>
          </div>
          <Link
            href="/dashboard/proctor"
            className="rounded-full border border-master-gold/30 bg-master-gold/10 px-4 py-2 text-sm text-master-gold"
          >
            Open Proctor HUD
          </Link>
        </div>
        <div className="mt-5 grid grid-cols-1 gap-3 lg:grid-cols-3">
          <div className="rounded-2xl border border-crisp-white/10 bg-obsidian/70 p-4">
            <div className="text-xs uppercase tracking-[0.18em] text-crisp-white/45">Upsell Revenue</div>
            <div className="mt-2 text-2xl text-crisp-white">{money(pulse.productSalesCents)}</div>
            <div className="mt-1 text-sm text-crisp-white/60">Product revenue recorded today.</div>
          </div>
          <div className="rounded-2xl border border-crisp-white/10 bg-obsidian/70 p-4">
            <div className="text-xs uppercase tracking-[0.18em] text-crisp-white/45">Lost Revenue</div>
            <div className="mt-2 text-2xl text-crisp-white">{money(pulse.forfeitedCents)}</div>
            <div className="mt-1 text-sm text-crisp-white/60">No-show and forfeiture impact.</div>
          </div>
          <div className="rounded-2xl border border-crisp-white/10 bg-obsidian/70 p-4">
            <div className="text-xs uppercase tracking-[0.18em] text-crisp-white/45">Recoverable</div>
            <div className="mt-2 text-2xl text-crisp-white">
              {money(pulse.forfeitedCents + pulse.productSalesCents)}
            </div>
            <div className="mt-1 text-sm text-crisp-white/60">
              Room to recover through rebook and product re-up.
            </div>
          </div>
        </div>
        <div className="mt-5 grid grid-cols-1 gap-3 lg:grid-cols-2">
          {hud.performance.slice(0, 4).map((row) => (
            <div
              key={row.slug}
              className="rounded-2xl border border-crisp-white/10 bg-obsidian/70 p-4"
            >
              <div className="flex items-center justify-between gap-3">
                <div className="text-lg text-crisp-white">{row.barber}</div>
                {row.isProctor ? (
                  <span className="rounded-full border border-master-gold/30 bg-master-gold/10 px-2 py-0.5 text-[10px] uppercase tracking-[0.18em] text-master-gold">
                    Proctor
                  </span>
                ) : null}
              </div>
              <div className="mt-3 grid grid-cols-2 gap-2 text-sm text-crisp-white/68">
                <div>Revenue: {money(row.revenueCents)}</div>
                <div>Avg ticket: {money(row.avgTicketCents)}</div>
                <div>Rebook: {pct(row.rebookRate)}</div>
                <div>No-show: {pct(row.noShowRate)}</div>
              </div>
            </div>
          ))}
        </div>
      </section>

      <section id="waitlist" className="rounded-3xl border border-crisp-white/10 bg-crisp-white/5 p-6">
        <div className="flex items-center justify-between gap-3">
          <div>
            <div className="text-xs uppercase tracking-[0.24em] text-master-gold">Waitlist</div>
            <h3 className="mt-1 text-2xl">Live money feed</h3>
          </div>
          <Link
            href="/api/waitlist"
            className="rounded-full border border-crisp-white/10 bg-crisp-white/5 px-4 py-2 text-sm text-crisp-white/80"
          >
            Inspect queue
          </Link>
        </div>
        <div className="mt-5 grid grid-cols-1 gap-3 lg:grid-cols-2">
          {waitlistEntries.length === 0 ? (
            <div className="rounded-2xl border border-crisp-white/10 bg-obsidian/70 p-4 text-sm text-crisp-white/60">
              No active waitlist entries.
            </div>
          ) : (
            waitlistEntries.map((entry) => (
              <div
                key={entry.id}
                className="rounded-2xl border border-crisp-white/10 bg-obsidian/70 p-4 text-sm"
              >
                <div className="flex items-center justify-between gap-3">
                  <div className="text-crisp-white">{entry.client.name ?? "Client"}</div>
                  <div className="rounded-full border border-crisp-white/10 px-2 py-0.5 text-[10px] uppercase tracking-[0.16em] text-crisp-white/55">
                    {entry.status}
                  </div>
                </div>
                <div className="mt-2 text-crisp-white/65">
                  {entry.barber?.name ?? "Any barber"} • {entry.service?.name ?? "Any service"}
                </div>
                <div className="mt-1 text-crisp-white/55">
                  {DateTime.fromJSDate(entry.windowStart).toFormat("h:mm a")} -{" "}
                  {DateTime.fromJSDate(entry.windowEnd).toFormat("h:mm a")}
                </div>
              </div>
            ))
          )}
        </div>
      </section>

      <section id="team" className="rounded-3xl border border-crisp-white/10 bg-crisp-white/5 p-6">
        <div className="flex items-center justify-between gap-3">
          <div>
            <div className="text-xs uppercase tracking-[0.24em] text-master-gold">Barbers</div>
            <h3 className="mt-1 text-2xl">Team performance</h3>
          </div>
          <Link
            href="/dashboard/barbers"
            className="rounded-full border border-crisp-white/10 bg-crisp-white/5 px-4 py-2 text-sm text-crisp-white/80"
          >
            Open Team Admin
          </Link>
        </div>
        <div className="mt-5 grid grid-cols-1 gap-3 lg:grid-cols-2">
          {hud.performance.map((row) => (
            <div
              key={row.slug}
              className="rounded-2xl border border-crisp-white/10 bg-obsidian/70 p-4"
            >
              <div className="flex items-center justify-between gap-3">
                <div className="text-lg text-crisp-white">{row.barber}</div>
                <div className="text-xs text-crisp-white/55">
                  {row.clients} clients • {row.appointments} appts
                </div>
              </div>
              <div className="mt-3 grid grid-cols-2 gap-2 text-sm text-crisp-white/68">
                <div>Revenue: {money(row.revenueCents)}</div>
                <div>Avg ticket: {money(row.avgTicketCents)}</div>
                <div>Rebook: {pct(row.rebookRate)}</div>
                <div>No-show: {pct(row.noShowRate)}</div>
              </div>
            </div>
          ))}
        </div>
      </section>

      <section id="marketing" className="rounded-3xl border border-crisp-white/10 bg-crisp-white/5 p-6">
        <div className="flex items-center justify-between gap-3">
          <div>
            <div className="text-xs uppercase tracking-[0.24em] text-master-gold">Marketing</div>
            <h3 className="mt-1 text-2xl">Autonomous outreach</h3>
            <p className="mt-1 text-sm text-crisp-white/65">
              Growth loops and retention sweeps already run in the background. The controls are
              here when you need to push a campaign manually.
            </p>
          </div>
          <Link
            href="/dashboard/proctor"
            className="rounded-full border border-master-gold/30 bg-master-gold/10 px-4 py-2 text-sm text-master-gold"
          >
            Review Performance
          </Link>
        </div>
        <div className="mt-5">
          <MarketingActions todayIso={now.toISODate() ?? ""} />
        </div>
      </section>

      <section id="products" className="rounded-3xl border border-crisp-white/10 bg-crisp-white/5 p-6">
        <div className="flex items-center justify-between gap-3">
          <div>
            <div className="text-xs uppercase tracking-[0.24em] text-master-gold">Products</div>
            <h3 className="mt-1 text-2xl">Upsell extension</h3>
            <p className="mt-1 text-sm text-crisp-white/65">
              Product sales and re-up signals are visible here, not hidden in a separate system.
            </p>
          </div>
        </div>
        <div className="mt-5 grid grid-cols-1 gap-3 lg:grid-cols-2">
          <div className="rounded-2xl border border-crisp-white/10 bg-obsidian/70 p-4">
            <div className="text-sm text-crisp-white/60">Today&apos;s product sales</div>
            <div className="mt-2 text-2xl text-crisp-white">{money(pulse.productSalesCents)}</div>
            <div className="mt-1 text-sm text-crisp-white/55">
              Track oil, enhancement, and retail pulls at checkout.
            </div>
          </div>
          <div className="rounded-2xl border border-crisp-white/10 bg-obsidian/70 p-4">
            <div className="text-sm text-crisp-white/60">Latest product sale</div>
            {topUpsell ? (
              <div className="mt-2">
                <div className="text-lg text-crisp-white">
                  {topUpsell.appointment?.client.name ?? "Client"}
                </div>
                <div className="text-sm text-crisp-white/65">
                  {topUpsell.appointment?.service.name ?? "Service"} •{" "}
                  {money(topUpsell.amountCents)} • {chattyDate(topUpsell.createdAt.toISOString())}
                </div>
              </div>
            ) : (
              <div className="mt-2 text-sm text-crisp-white/60">No product sale data yet.</div>
            )}
          </div>
        </div>
      </section>

      <section id="settings" className="rounded-3xl border border-crisp-white/10 bg-crisp-white/5 p-6">
        <div className="flex items-center justify-between gap-3">
          <div>
            <div className="text-xs uppercase tracking-[0.24em] text-master-gold">Settings</div>
            <h3 className="mt-1 text-2xl">Brand, policies, and shop controls</h3>
            <p className="mt-1 text-sm text-crisp-white/65">
              This updates the shop identity that the platform uses when the operator logs in.
            </p>
          </div>
        </div>
        {shop ? (
          <div className="mt-5">
            <ShopSettingsForm
              shop={{
                name: shop.name,
                theme: {
                  primary: shop.primaryColor,
                  secondary: shop.secondaryColor,
                  logoUrl: shop.logoUrl,
                },
                policy: coercePolicySettings(shop.policySettings ?? shop.settings ?? null),
              }}
            />
          </div>
        ) : (
          <div className="mt-5 rounded-2xl border border-crisp-white/10 bg-obsidian/70 p-4 text-sm text-crisp-white/60">
            No shop was resolved for this session.
          </div>
        )}
      </section>
    </div>
  );
}

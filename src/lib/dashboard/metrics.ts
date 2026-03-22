import { DateTime } from "luxon";

import { SHOP_TIME_ZONE } from "@/lib/booking/config";
import { prisma } from "@/lib/prisma";

export async function dailyPulse(isoDate?: string, shopId?: string | null) {
  const day = isoDate
    ? DateTime.fromISO(isoDate, { zone: SHOP_TIME_ZONE })
    : DateTime.now().setZone(SHOP_TIME_ZONE);
  const start = day.startOf("day").toJSDate();
  const end = day.endOf("day").toJSDate();

  const [transactions, appointments] = await Promise.all([
    prisma.transaction.findMany({
      where: {
        createdAt: { gte: start, lte: end },
        ...(shopId
          ? {
              appointment: {
                shopId,
              },
            }
          : {}),
      },
      select: { amountCents: true, type: true },
    }),
    prisma.appointment.findMany({
      where: { startAt: { gte: start, lte: end }, shopId: shopId ?? undefined },
      select: { status: true },
    }),
  ]);

  let revenueCents = 0;
  let forfeitedCents = 0;
  let productSalesCents = 0;
  for (const t of transactions) {
    revenueCents += t.amountCents;
    if (t.type === "FORFEITED_FUNDS" || t.type === "NO_SHOW_FEE") {
      forfeitedCents += t.amountCents;
    }
    if (t.type === "PRODUCT_SALE") productSalesCents += t.amountCents;
  }

  const booked = appointments.length;
  const noShows = appointments.filter(
    (a) => a.status === "NO_SHOW" || a.status === "LATE_FORFEIT",
  ).length;
  const completed = appointments.filter((a) => a.status === "COMPLETED").length;

  return {
    date: day.toISODate() || "",
    revenueCents,
    forfeitedCents,
    productSalesCents,
    booked,
    noShows,
    completed,
  };
}

export async function proctorHud(isoDate?: string, shopId?: string | null) {
  const day = isoDate
    ? DateTime.fromISO(isoDate, { zone: SHOP_TIME_ZONE })
    : DateTime.now().setZone(SHOP_TIME_ZONE);
  const start = day.startOf("day").toJSDate();
  const end = day.endOf("day").toJSDate();

  const barbers = await prisma.barber.findMany({
    where: { isActive: true, shopId: shopId ?? undefined },
    select: {
      name: true,
      slug: true,
      isProctor: true,
      appointments: {
        where: { startAt: { gte: start, lte: end } },
        select: {
          clientId: true,
          startAt: true,
          endAt: true,
          service: { select: { durationMin: true, priceCents: true } },
          status: true,
          notes: true,
        },
      },
    },
  });

  const performance = barbers.map((b) => {
    let scheduledMin = 0;
    let actualMin = 0;
    let revenueCents = 0;
    let noShowCount = 0;
    let rebookCount = 0;
    const clients = new Set<string>();
    for (const a of b.appointments) {
      scheduledMin += a.service.durationMin;
      actualMin += Math.max(
        0,
        Math.round((a.endAt.getTime() - a.startAt.getTime()) / 60000),
      );
      revenueCents += a.service.priceCents;
      clients.add(a.clientId);
      if (a.status === "NO_SHOW" || a.status === "LATE_FORFEIT") noShowCount += 1;
      if (a.notes) {
        try {
          const parsed = JSON.parse(a.notes) as { upsells?: Array<{ priceCents?: number }> };
          if (Array.isArray(parsed.upsells)) {
            for (const upsell of parsed.upsells) {
              revenueCents += Number(upsell.priceCents ?? 0);
            }
          }
        } catch {
          // ignore malformed notes payloads
        }
      }
    }
    if (b.appointments.length > 1) {
      for (const a of b.appointments) {
        const repeat = b.appointments.some(
          (other) =>
            other.clientId === a.clientId &&
            other.startAt.getTime() < a.startAt.getTime() &&
            a.startAt.getTime() - other.startAt.getTime() <= 45 * 86_400_000,
        );
        if (repeat) rebookCount += 1;
      }
    }
    const efficiency =
      scheduledMin === 0 ? 100 : Math.max(0, Math.min(150, (scheduledMin / actualMin) * 100));
    const appointmentCount = b.appointments.length;
    const avgTicketCents = appointmentCount === 0 ? 0 : Math.round(revenueCents / appointmentCount);
    return {
      barber: b.name,
      slug: b.slug,
      isProctor: b.isProctor,
      scheduledMin,
      actualMin,
      efficiency: Number(efficiency.toFixed(1)),
      appointments: appointmentCount,
      clients: clients.size,
      revenueCents,
      avgTicketCents,
      rebookRate: appointmentCount === 0 ? 0 : Number(((rebookCount / appointmentCount) * 100).toFixed(1)),
      noShowRate: appointmentCount === 0 ? 0 : Number(((noShowCount / appointmentCount) * 100).toFixed(1)),
    };
  });

  return {
    date: day.toISODate() || "",
    performance,
  };
}

export async function liveSeatStatus(atIso?: string, shopId?: string | null) {
  const at = atIso
    ? DateTime.fromISO(atIso, { zone: SHOP_TIME_ZONE })
    : DateTime.now().setZone(SHOP_TIME_ZONE);
  const current = at.toJSDate();

  const [activeBarbers, occupied] = await Promise.all([
    prisma.barber.count({ where: { isActive: true, shopId: shopId ?? undefined } }),
    prisma.appointment.count({
      where: {
        shopId: shopId ?? undefined,
        startAt: { lte: current },
        endAt: { gt: current },
        status: { in: ["CHECKED_IN", "IN_CHAIR", "BOOKED"] },
      },
    }),
  ]);
  const openSeats = Math.max(0, activeBarbers - occupied);
  return { atIso: at.toISO(), activeBarbers, occupiedSeats: occupied, openSeats };
}

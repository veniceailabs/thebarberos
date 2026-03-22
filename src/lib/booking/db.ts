import { DateTime } from "luxon";

import { prisma } from "@/lib/prisma";
import { SHOP_TIME_ZONE } from "@/lib/booking/config";
import type { BusyInterval } from "@/lib/booking/types";

export type BarberOption = {
  id: string; // slug for public API/UI
  name: string;
  specialty: string | null;
};

function normalizeDayLuxonToZeroBased(luxonWeekday: number) {
  // Luxon: 1=Mon..7=Sun. We want 0=Sun..6=Sat.
  if (luxonWeekday === 7) return 0;
  return luxonWeekday;
}

export async function listActiveBarbers(shopId?: string | null): Promise<BarberOption[]> {
  const barbers = await prisma.barber.findMany({
    where: { isActive: true, shopId: shopId ?? undefined },
    orderBy: { name: "asc" },
    select: { slug: true, name: true, specialty: true },
  });
  return barbers.map((b) => ({ id: b.slug, name: b.name, specialty: b.specialty }));
}

export async function getBarberBySlug(slug: string, shopId?: string | null) {
  return prisma.barber.findUnique({
    where: { slug },
    select: { id: true, slug: true, name: true, specialty: true, isActive: true, shopId: true },
  }).then((b) => {
    if (!b) return null;
    if (shopId && b.shopId && b.shopId !== shopId) return null;
    return b;
  });
}

export async function barberWorkingWindowFromDb(
  barberSlug: string,
  isoDate: string,
  shopId?: string | null,
) {
  const day = DateTime.fromISO(isoDate, { zone: SHOP_TIME_ZONE });
  if (!day.isValid) return null;
  const dayZero = normalizeDayLuxonToZeroBased(day.weekday);

  const barber = await prisma.barber.findUnique({
    where: { slug: barberSlug },
    include: {
      workingHours: {
        where: { isActive: true, dayOfWeek: dayZero },
        orderBy: { startMin: "asc" },
        take: 1,
      },
    },
  });
  if (!barber || !barber.isActive || barber.workingHours.length === 0) return null;
  if (shopId && barber.shopId && barber.shopId !== shopId) return null;

  const wh = barber.workingHours[0];
  const start = day.startOf("day").plus({ minutes: wh.startMin });
  const end = day.startOf("day").plus({ minutes: wh.endMin });
  return {
    barberId: barber.id,
    barberSlug: barber.slug,
    barberName: barber.name,
    start,
    end,
  };
}

export async function busyIntervalsFromDb(args: {
  barberId: string;
  windowStartIso: string;
  windowEndIso: string;
}): Promise<BusyInterval[]> {
  const appointments = await prisma.appointment.findMany({
    where: {
      barberId: args.barberId,
      status: { in: ["BOOKED", "CHECKED_IN", "IN_CHAIR", "COMPLETED"] },
      AND: [
        { startAt: { lt: new Date(args.windowEndIso) } },
        { endAt: { gt: new Date(args.windowStartIso) } },
      ],
    },
    select: { startAt: true, endAt: true },
    orderBy: { startAt: "asc" },
  });

  return appointments.map((a) => ({
    startMs: a.startAt.getTime(),
    // `endAt` in DB is persisted as service end + buffer.
    endMs: a.endAt.getTime(),
  }));
}

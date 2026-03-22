import { NextResponse } from "next/server";
import { DateTime } from "luxon";

import { SHOP_TIME_ZONE } from "@/lib/booking/config";
import { prisma } from "@/lib/prisma";

export async function GET() {
  const now = DateTime.now().setZone(SHOP_TIME_ZONE);
  const weekStart = now.startOf("week").toJSDate();
  const weekEnd = now.endOf("week").toJSDate();

  const barbers = await prisma.barber.findMany({
    where: { isActive: true },
    include: {
      appointments: {
        where: { startAt: { gte: weekStart, lte: weekEnd } },
        select: { status: true },
      },
    },
  });

  const rows = barbers.map((b) => {
    const total = b.appointments.length;
    const productive = b.appointments.filter((a) =>
      ["BOOKED", "CHECKED_IN", "IN_CHAIR", "COMPLETED"].includes(a.status),
    ).length;
    const bookedPct = total === 0 ? 0 : (productive / total) * 100;
    return {
      barber: b.name,
      slug: b.slug,
      bookedPct: Number(bookedPct.toFixed(1)),
      fire: bookedPct >= 95,
    };
  });

  return NextResponse.json({ ok: true, weekOf: now.toISODate(), rows });
}


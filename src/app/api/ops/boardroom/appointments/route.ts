import { NextResponse } from "next/server";
import { DateTime } from "luxon";

import { SHOP_TIME_ZONE } from "@/lib/booking/config";
import { prisma } from "@/lib/prisma";

export async function GET() {
  const now = DateTime.now().setZone(SHOP_TIME_ZONE).minus({ hours: 1 }).toJSDate();
  const end = DateTime.now().setZone(SHOP_TIME_ZONE).plus({ days: 7 }).toJSDate();
  const appointments = await prisma.appointment.findMany({
    where: {
      startAt: { gte: now, lte: end },
      status: { in: ["BOOKED", "CHECKED_IN"] },
    },
    include: {
      client: { select: { name: true, phone: true } },
      barber: { select: { name: true, slug: true } },
      service: { select: { name: true } },
    },
    orderBy: { startAt: "asc" },
    take: 200,
  });
  return NextResponse.json({ ok: true, appointments });
}


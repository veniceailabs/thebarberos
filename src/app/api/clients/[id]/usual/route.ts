import { NextResponse } from "next/server";
import { DateTime } from "luxon";

import { SHOP_TIME_ZONE } from "@/lib/booking/config";
import { computeAvailabilityForBarberFromDb } from "@/lib/booking/jcurve";
import { prisma } from "@/lib/prisma";
import { buildClientSnapshot, buildRetentionTouches } from "@/lib/revenue-engine";

export async function GET(
  _req: Request,
  ctx: { params: Promise<{ id: string }> },
) {
  const { id } = await ctx.params;
  const client = await prisma.client.findUnique({
    where: { id },
    include: {
      appointments: {
        orderBy: { startAt: "desc" },
        take: 20,
        include: { barber: true, service: true },
      },
    },
  });
  if (!client) return NextResponse.json({ ok: false, error: "not_found" }, { status: 404 });
  const last = client.appointments[0] ?? null;
  const preferredServiceId = client.theUsualServiceId ?? last?.service.id ?? null;
  if (!preferredServiceId) {
    return NextResponse.json({ ok: false, error: "no_usual_service" }, { status: 404 });
  }
  const service = await prisma.service.findUnique({ where: { id: preferredServiceId } });
  if (!service) return NextResponse.json({ ok: false, error: "service_missing" }, { status: 404 });

  const snapshot = buildClientSnapshot({
    client,
    appointments: client.appointments,
  });

  const barberSlug = last?.barber.slug;
  const today = DateTime.now().setZone(SHOP_TIME_ZONE).toISODate() ?? new Date().toISOString().slice(0, 10);
  const min = await prisma.service.aggregate({
    _min: { durationMin: true },
    where: { isActive: true },
  });

  const computed = barberSlug
    ? await computeAvailabilityForBarberFromDb({
        barberSlug,
        isoDate: today,
        serviceDurationMin: service.durationMin,
        minBookableBlockMin: (min._min.durationMin ?? service.durationMin) + service.bufferMinAfter,
        bufferMin: service.bufferMinAfter,
      })
    : null;

  const touches = buildRetentionTouches({
    clientName: client.name,
    lastVisitIso: snapshot.lastVisitIso ?? undefined,
  });

  return NextResponse.json({
    ok: true,
    deepLink: `/book/time?serviceId=${encodeURIComponent(service.id)}`,
    barberSlug,
    service: {
      id: service.id,
      name: service.name,
    },
    snapshot,
    touches,
    slots: computed?.slots.slice(0, 3) ?? [],
    nextVisitIso: snapshot.nextVisitIso ?? null,
    reminderIso: snapshot.reminderIso ?? null,
    winbackIso: snapshot.winbackIso ?? null,
  });
}

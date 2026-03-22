import { NextResponse } from "next/server";
import { DateTime } from "luxon";

import { BUFFER_MIN, SHOP_TIME_ZONE } from "@/lib/booking/config";
import { prisma } from "@/lib/prisma";
import { verifyWaitlistClaim } from "@/lib/waitlist-claim";

export async function GET(req: Request) {
  const url = new URL(req.url);
  const token = url.searchParams.get("token") ?? undefined;
  const payload = verifyWaitlistClaim(token);
  if (!payload) {
    return NextResponse.json({ ok: false, error: "invalid_or_expired_token" }, { status: 403 });
  }

  const result = await prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${payload.waitlistEntryId}))`;

    const entry = await tx.waitlistEntry.findUnique({
      where: { id: payload.waitlistEntryId },
      include: { client: { select: { theUsualServiceId: true } } },
    });
    if (!entry) return { ok: false as const, error: "entry_not_found" };
    if (entry.status === "BOOKED") return { ok: false as const, error: "slot_already_claimed" };

    const barber = await tx.barber.findUnique({ where: { id: payload.barberId } });
    if (!barber || !barber.isActive) {
      return { ok: false as const, error: "barber_unavailable" };
    }
    const service = await tx.service.findUnique({ where: { id: payload.serviceId } });
    if (!service || !service.isActive) {
      return { ok: false as const, error: "service_unavailable" };
    }

    const start = DateTime.fromISO(payload.slotStartIso, { zone: SHOP_TIME_ZONE });
    const end = start.plus({ minutes: service.durationMin + (service.bufferMinAfter || BUFFER_MIN) });
    if (!start.isValid || !end.isValid) {
      return { ok: false as const, error: "invalid_slot" };
    }

    const overlap = await tx.appointment.findFirst({
      where: {
        barberId: barber.id,
        status: { in: ["BOOKED", "CHECKED_IN", "IN_CHAIR", "COMPLETED"] },
        AND: [
          { startAt: { lt: end.toJSDate() } },
          { endAt: { gt: start.toJSDate() } },
        ],
      },
      select: { id: true },
    });
    if (overlap) {
      return { ok: false as const, error: "slot_no_longer_available" };
    }

    const appointment = await tx.appointment.create({
      data: {
        barberId: barber.id,
        clientId: entry.clientId,
        serviceId: service.id,
        startAt: start.toJSDate(),
        endAt: end.toJSDate(),
        notes: `Waitlist claim for ${payload.barberName} at ${start.toFormat("h:mm a")}.`,
      },
      select: { id: true },
    });

    await tx.waitlistEntry.update({
      where: { id: entry.id },
      data: { status: "BOOKED", notifiedAt: entry.notifiedAt ?? new Date() },
    });

    if (!entry.client.theUsualServiceId) {
      await tx.client.update({
        where: { id: entry.clientId },
        data: { theUsualServiceId: service.id },
      });
    }

    return {
      ok: true as const,
      appointmentId: appointment.id,
      startIso: start.toISO(),
      barberName: barber.name,
    };
  });

  if (!result.ok) {
    return NextResponse.json(result, { status: 409 });
  }

  return NextResponse.json(result);
}

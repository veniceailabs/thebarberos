import crypto from "crypto";
import { NextResponse } from "next/server";
import { DateTime } from "luxon";
import { z } from "zod";

import { BUFFER_MIN, LEAD_TIME_MIN, SHOP_TIME_ZONE } from "@/lib/booking/config";
import { prisma } from "@/lib/prisma";
import { SeedlingController } from "@/lib/seedlings/controller";

const BodySchema = z.object({
  appointmentId: z.string().min(1),
  toBarberSlug: z.string().min(1),
  proposedStartIso: z.string().min(1),
  expiresInMin: z.number().int().min(5).max(180).optional(),
});

export async function GET() {
  const offers = await prisma.rescheduleOffer.findMany({
    where: { status: "PENDING" },
    include: {
      appointment: {
        include: { client: true, service: true, barber: true },
      },
      toBarber: true,
      fromBarber: true,
    },
    orderBy: { createdAt: "desc" },
    take: 100,
  });
  return NextResponse.json({ ok: true, offers });
}

export async function POST(req: Request) {
  const json = await req.json().catch(() => null);
  const parsed = BodySchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json({ ok: false, error: "invalid_payload" }, { status: 400 });
  }
  const data = parsed.data;

  const appt = await prisma.appointment.findUnique({
    where: { id: data.appointmentId },
    include: { client: true, service: true, barber: true },
  });
  if (!appt) return NextResponse.json({ ok: false, error: "appointment_not_found" }, { status: 404 });
  const toBarber = await prisma.barber.findUnique({ where: { slug: data.toBarberSlug } });
  if (!toBarber || !toBarber.isActive) {
    return NextResponse.json({ ok: false, error: "target_barber_not_found" }, { status: 404 });
  }

  const proposedStart = DateTime.fromISO(data.proposedStartIso, { zone: SHOP_TIME_ZONE });
  if (!proposedStart.isValid) {
    return NextResponse.json({ ok: false, error: "invalid_start" }, { status: 400 });
  }
  const leadGate = DateTime.now().setZone(SHOP_TIME_ZONE).plus({ minutes: LEAD_TIME_MIN });
  if (proposedStart < leadGate) {
    return NextResponse.json({ ok: false, error: "lead_time_violation" }, { status: 409 });
  }
  const proposedEnd = proposedStart.plus({
    minutes: appt.service.durationMin + (appt.service.bufferMinAfter || BUFFER_MIN),
  });

  const overlap = await prisma.appointment.findFirst({
    where: {
      barberId: toBarber.id,
      id: { not: appt.id },
      status: { in: ["BOOKED", "CHECKED_IN", "IN_CHAIR", "COMPLETED"] },
      AND: [
        { startAt: { lt: proposedEnd.toJSDate() } },
        { endAt: { gt: proposedStart.toJSDate() } },
      ],
    },
    select: { id: true },
  });
  if (overlap) {
    return NextResponse.json({ ok: false, error: "target_slot_unavailable" }, { status: 409 });
  }

  const clientToken = crypto.randomBytes(24).toString("hex");
  const expiresAt = DateTime.now()
    .setZone(SHOP_TIME_ZONE)
    .plus({ minutes: data.expiresInMin ?? 30 });

  const offer = await prisma.rescheduleOffer.create({
    data: {
      appointmentId: appt.id,
      fromBarberId: appt.barberId,
      toBarberId: toBarber.id,
      proposedStartAt: proposedStart.toJSDate(),
      proposedEndAt: proposedEnd.toJSDate(),
      expiresAt: expiresAt.toJSDate(),
      clientToken,
      snapshot: {
        clientPreferences: appt.client.preferences,
        clientNotes: appt.client.notes,
        appointmentNotes: appt.notes,
        fromBarber: appt.barber.name,
        toBarber: toBarber.name,
        service: appt.service.name,
      },
    },
  });

  if (appt.client.phone) {
    const base = process.env.NEXT_PUBLIC_APP_URL || "https://thebarberos.vercel.app";
    const acceptUrl = `${base}/api/ops/boardroom/offer/${offer.id}/accept?token=${clientToken}`;
    const rejectUrl = `${base}/api/ops/boardroom/offer/${offer.id}/reject?token=${clientToken}`;
    const seedling = new SeedlingController();
    await seedling.enqueueSms({
      to: appt.client.phone,
      body: `Update: We can move your appointment to ${toBarber.name} at ${proposedStart.toFormat(
        "h:mm a",
      )}. Reply via links: Accept ${acceptUrl} or Decline ${rejectUrl}`,
    });
  }

  return NextResponse.json({ ok: true, offerId: offer.id });
}

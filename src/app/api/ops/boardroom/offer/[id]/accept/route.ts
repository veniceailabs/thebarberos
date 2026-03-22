import { NextResponse } from "next/server";

import { prisma } from "@/lib/prisma";

export async function GET(
  req: Request,
  ctx: { params: Promise<{ id: string }> },
) {
  const { id } = await ctx.params;
  const url = new URL(req.url);
  const token = url.searchParams.get("token");
  if (!token) return NextResponse.json({ ok: false, error: "missing_token" }, { status: 400 });

  const offer = await prisma.rescheduleOffer.findUnique({
    where: { id },
    include: { appointment: { include: { client: true, service: true } }, toBarber: true },
  });
  if (!offer) return NextResponse.json({ ok: false, error: "offer_not_found" }, { status: 404 });
  if (offer.clientToken !== token) {
    return NextResponse.json({ ok: false, error: "invalid_token" }, { status: 403 });
  }
  if (offer.status !== "PENDING") {
    return NextResponse.json({ ok: false, error: "offer_not_pending" }, { status: 409 });
  }
  if (offer.expiresAt.getTime() < Date.now()) {
    await prisma.rescheduleOffer.update({
      where: { id },
      data: { status: "EXPIRED" },
    });
    return NextResponse.json({ ok: false, error: "offer_expired" }, { status: 410 });
  }

  const overlap = await prisma.appointment.findFirst({
    where: {
      barberId: offer.toBarberId,
      id: { not: offer.appointmentId },
      status: { in: ["BOOKED", "CHECKED_IN", "IN_CHAIR", "COMPLETED"] },
      AND: [
        { startAt: { lt: offer.proposedEndAt } },
        { endAt: { gt: offer.proposedStartAt } },
      ],
    },
  });
  if (overlap) {
    return NextResponse.json({ ok: false, error: "slot_no_longer_available" }, { status: 409 });
  }

  const handoff = offer.snapshot as {
    clientPreferences?: unknown;
    clientNotes?: string;
    appointmentNotes?: string;
    fromBarber?: string;
    toBarber?: string;
  };
  const note = [
    offer.appointment.notes || "",
    handoff?.appointmentNotes ? `Prior notes: ${handoff.appointmentNotes}` : "",
    handoff?.clientNotes ? `Client notes: ${handoff.clientNotes}` : "",
    handoff?.clientPreferences
      ? `Client preferences: ${JSON.stringify(handoff.clientPreferences)}`
      : "",
    `Rescheduled from ${handoff?.fromBarber ?? "previous barber"} to ${
      handoff?.toBarber ?? "new barber"
    } with client approval.`,
  ]
    .filter(Boolean)
    .join("\n");

  await prisma.$transaction([
    prisma.appointment.update({
      where: { id: offer.appointmentId },
      data: {
        barberId: offer.toBarberId,
        startAt: offer.proposedStartAt,
        endAt: offer.proposedEndAt,
        notes: note,
      },
    }),
    prisma.rescheduleOffer.update({
      where: { id },
      data: { status: "ACCEPTED", acceptedAt: new Date() },
    }),
  ]);

  return NextResponse.json({ ok: true, status: "accepted" });
}


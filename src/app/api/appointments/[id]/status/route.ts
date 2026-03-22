import { NextResponse } from "next/server";
import { z } from "zod";

import { prisma } from "@/lib/prisma";
import { SeedlingController } from "@/lib/seedlings/controller";

const BodySchema = z.object({
  status: z.enum([
    "BOOKED",
    "CHECKED_IN",
    "IN_CHAIR",
    "COMPLETED",
    "CANCELLED",
    "LATE_FORFEIT",
    "NO_SHOW",
  ]),
});

export async function PATCH(
  req: Request,
  ctx: { params: Promise<{ id: string }> },
) {
  const { id } = await ctx.params;
  const json = await req.json().catch(() => null);
  const parsed = BodySchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json({ ok: false, error: "invalid_payload" }, { status: 400 });
  }

  const updated = await prisma.appointment.update({
    where: { id },
    data: { status: parsed.data.status },
    select: {
      id: true,
      status: true,
      barberId: true,
      serviceId: true,
      startAt: true,
      endAt: true,
    },
  });

  const seedling = new SeedlingController();
  if (parsed.data.status === "CANCELLED" || parsed.data.status === "LATE_FORFEIT") {
    await seedling.enqueueWaitlistNotify({
      barberId: updated.barberId,
      serviceId: updated.serviceId,
      windowStartIso: updated.startAt.toISOString(),
      windowEndIso: updated.endAt.toISOString(),
      reason: parsed.data.status === "CANCELLED" ? "cancellation" : "late_forfeit",
    });
  }

  return NextResponse.json({ ok: true, appointment: updated });
}


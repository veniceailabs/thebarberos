import { NextResponse } from "next/server";
import { z } from "zod";

import { prisma } from "@/lib/prisma";
import { SeedlingController } from "@/lib/seedlings/controller";

const BodySchema = z.object({
  action: z.enum(["IM_HERE", "CHAIR_READY"]),
});

export async function POST(
  req: Request,
  ctx: { params: Promise<{ id: string }> },
) {
  const { id } = await ctx.params;
  const json = await req.json().catch(() => null);
  const parsed = BodySchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json({ ok: false, error: "invalid_payload" }, { status: 400 });
  }

  const appt = await prisma.appointment.findUnique({
    where: { id },
    include: { client: true, barber: true },
  });
  if (!appt) {
    return NextResponse.json({ ok: false, error: "not_found" }, { status: 404 });
  }

  const status = parsed.data.action === "IM_HERE" ? "CHECKED_IN" : "IN_CHAIR";
  const updated = await prisma.appointment.update({
    where: { id },
    data: { status },
    select: { id: true, status: true },
  });

  if (appt.client.phone) {
    const seedling = new SeedlingController();
    await seedling.enqueueSms({
      to: appt.client.phone,
      body:
        parsed.data.action === "IM_HERE"
          ? `You're checked in. We'll text when your chair is ready.`
          : `Your chair is ready. ${appt.barber.name} is ready for you now.`,
    });
  }

  return NextResponse.json({ ok: true, appointment: updated });
}

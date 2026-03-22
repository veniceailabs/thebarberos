import { NextResponse } from "next/server";
import { z } from "zod";

import { prisma } from "@/lib/prisma";

const CreateSchema = z.object({
  clientId: z.string().min(1),
  barberSlug: z.string().optional(),
  serviceId: z.string().optional(),
  windowStartIso: z.string().min(1),
  windowEndIso: z.string().min(1),
});

export async function GET() {
  const entries = await prisma.waitlistEntry.findMany({
    where: { status: "ACTIVE" },
    include: { client: true },
    orderBy: { createdAt: "asc" },
    take: 100,
  });
  return NextResponse.json({ ok: true, entries });
}

export async function POST(req: Request) {
  const json = await req.json().catch(() => null);
  const parsed = CreateSchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json({ ok: false, error: "invalid_payload" }, { status: 400 });
  }
  const data = parsed.data;
  const barber = data.barberSlug
    ? await prisma.barber.findUnique({ where: { slug: data.barberSlug }, select: { id: true } })
    : null;

  const entry = await prisma.waitlistEntry.create({
    data: {
      clientId: data.clientId,
      barberId: barber?.id,
      serviceId: data.serviceId,
      windowStart: new Date(data.windowStartIso),
      windowEnd: new Date(data.windowEndIso),
      status: "ACTIVE",
    },
  });
  return NextResponse.json({ ok: true, entry });
}


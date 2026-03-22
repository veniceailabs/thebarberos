import { NextResponse } from "next/server";
import { z } from "zod";

import { prisma } from "@/lib/prisma";
import { SeedlingController } from "@/lib/seedlings/controller";

const BodySchema = z.object({
  barberSlug: z.string().min(1),
  provider: z.literal("google").default("google"),
  providerUserId: z.string().optional(),
  syncEnabled: z.boolean().optional(),
});

export async function GET() {
  const accounts = await prisma.calendarAccount.findMany({
    include: { barber: { select: { name: true, slug: true } } },
    orderBy: { updatedAt: "desc" },
  });
  return NextResponse.json({ ok: true, accounts });
}

export async function POST(req: Request) {
  const json = await req.json().catch(() => null);
  const parsed = BodySchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json({ ok: false, error: "invalid_payload" }, { status: 400 });
  }
  const barber = await prisma.barber.findUnique({ where: { slug: parsed.data.barberSlug } });
  if (!barber) {
    return NextResponse.json({ ok: false, error: "unknown_barber" }, { status: 404 });
  }
  const existing = await prisma.calendarAccount.findFirst({
    where: { barberId: barber.id, provider: parsed.data.provider },
  });
  const account = existing
    ? await prisma.calendarAccount.update({
        where: { id: existing.id },
        data: {
          providerUserId: parsed.data.providerUserId,
          syncEnabled: parsed.data.syncEnabled ?? true,
        },
      })
    : await prisma.calendarAccount.create({
        data: {
          barberId: barber.id,
          provider: parsed.data.provider,
          providerUserId: parsed.data.providerUserId,
          syncEnabled: parsed.data.syncEnabled ?? true,
        },
      });

  const q = new SeedlingController();
  await q.enqueueCalendarSync({ barberSlug: barber.slug, direction: "pull" });

  return NextResponse.json({ ok: true, account });
}

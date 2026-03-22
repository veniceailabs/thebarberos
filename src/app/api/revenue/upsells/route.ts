import { NextResponse } from "next/server";
import { z } from "zod";

import { buildClientSnapshot, buildUpsellOptions } from "@/lib/revenue-engine";
import { prisma } from "@/lib/prisma";

const QuerySchema = z.object({
  serviceId: z.string().min(1),
  phone: z.string().min(3).optional(),
  email: z.string().email().optional(),
});

export async function GET(req: Request) {
  const url = new URL(req.url);
  const parsed = QuerySchema.safeParse({
    serviceId: url.searchParams.get("serviceId") ?? undefined,
    phone: url.searchParams.get("phone") ?? undefined,
    email: url.searchParams.get("email") ?? undefined,
  });
  if (!parsed.success) {
    return NextResponse.json({ ok: false, error: "invalid_query" }, { status: 400 });
  }

  const { serviceId, phone, email } = parsed.data;
  const client = phone || email
    ? await prisma.client.findFirst({
        where: {
          OR: [
            ...(phone ? [{ phone }] : []),
            ...(email ? [{ email }] : []),
          ],
        },
        include: {
          appointments: {
            orderBy: { startAt: "desc" },
            take: 20,
            include: { barber: true, service: true },
          },
        },
      })
    : null;

  const snapshot = client
    ? buildClientSnapshot({ client, appointments: client.appointments })
    : null;

  const result = buildUpsellOptions({
    serviceId,
    client: snapshot
      ? {
          lastServices: client!.appointments.map((a) => a.service.name),
          avgTicketCents: client!.appointments.reduce((sum, a) => sum + a.service.priceCents, 0) /
            Math.max(1, client!.appointments.length),
          visitFrequencyDays: snapshot.daysSinceLastVisit,
          preferences: client!.preferences,
        }
      : undefined,
  });

  return NextResponse.json({
    ok: true,
    upsells: result.options,
    heading: result.heading,
    rationale: result.rationale,
    clientSnapshot: snapshot,
  });
}

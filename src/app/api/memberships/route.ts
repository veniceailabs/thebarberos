import { NextResponse } from "next/server";
import { z } from "zod";

import { prisma } from "@/lib/prisma";

const CreateSchema = z.object({
  clientId: z.string().min(1),
  tier: z.string().min(1),
  status: z.enum(["ACTIVE", "PAUSED", "CANCELLED"]).optional(),
  stripeSubscriptionId: z.string().optional(),
});

export async function GET() {
  const memberships = await prisma.membership.findMany({
    include: { client: { select: { name: true, phone: true, email: true } } },
    orderBy: { createdAt: "desc" },
  });
  return NextResponse.json({ ok: true, memberships });
}

export async function POST(req: Request) {
  const json = await req.json().catch(() => null);
  const parsed = CreateSchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json({ ok: false, error: "invalid_payload" }, { status: 400 });
  }
  const m = await prisma.membership.create({
    data: {
      clientId: parsed.data.clientId,
      tier: parsed.data.tier,
      status: parsed.data.status ?? "ACTIVE",
      stripeSubscriptionId: parsed.data.stripeSubscriptionId,
    },
  });
  return NextResponse.json({ ok: true, membership: m });
}


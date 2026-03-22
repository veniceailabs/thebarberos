import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { z } from "zod";

import { prisma } from "@/lib/prisma";
import { resolveShopFromRequest } from "@/lib/tenant";

const ClientSchema = z.object({
  name: z.string().min(1),
  phone: z.string().min(7),
  email: z.string().email().optional(),
  isVIP: z.boolean().optional(),
  lateCount: z.number().int().min(0).optional(),
  notes: z.string().optional(),
  preferences: z.record(z.string(), z.string()).optional(),
  theUsualServiceId: z.string().optional(),
});

export async function GET(req: Request) {
  const { shop } = await resolveShopFromRequest(req);
  const clients = await prisma.client.findMany({
    where: { shopId: shop?.id ?? undefined },
    orderBy: { createdAt: "desc" },
    take: 200,
  });
  return NextResponse.json({ ok: true, clients });
}

export async function POST(req: Request) {
  const { shop } = await resolveShopFromRequest(req);
  const json = await req.json().catch(() => null);
  const parsed = ClientSchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json({ ok: false, error: "invalid_payload" }, { status: 400 });
  }
  const data = parsed.data;

  try {
    const client = await prisma.client.create({
      data: {
        name: data.name,
        phone: data.phone,
        email: data.email,
        isVIP: data.isVIP ?? false,
        lateCount: data.lateCount ?? 0,
        notes: data.notes,
        shopId: shop?.id,
        theUsualServiceId: data.theUsualServiceId,
        preferences: data.preferences
          ? (data.preferences as Prisma.InputJsonValue)
          : Prisma.JsonNull,
      },
    });
    return NextResponse.json({ ok: true, client });
  } catch {
    return NextResponse.json({ ok: false, error: "phone_or_email_exists" }, { status: 409 });
  }
}

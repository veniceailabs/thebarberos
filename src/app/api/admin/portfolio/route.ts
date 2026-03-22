import { NextResponse } from "next/server";
import { z } from "zod";

import { prisma } from "@/lib/prisma";

const BodySchema = z.object({
  clientId: z.string().min(1),
  barberSlug: z.string().optional(),
  imageUrl: z.string().url(),
  caption: z.string().optional(),
});

export async function GET(req: Request) {
  const url = new URL(req.url);
  const clientId = url.searchParams.get("clientId");
  const assets = await prisma.portfolioAsset.findMany({
    where: { clientId: clientId ?? undefined },
    orderBy: { createdAt: "desc" },
    include: { barber: { select: { name: true, slug: true } }, client: { select: { name: true } } },
    take: 200,
  });
  return NextResponse.json({ ok: true, assets });
}

export async function POST(req: Request) {
  const json = await req.json().catch(() => null);
  const parsed = BodySchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json({ ok: false, error: "invalid_payload" }, { status: 400 });
  }
  const barber = parsed.data.barberSlug
    ? await prisma.barber.findUnique({ where: { slug: parsed.data.barberSlug }, select: { id: true } })
    : null;
  const asset = await prisma.portfolioAsset.create({
    data: {
      clientId: parsed.data.clientId,
      barberId: barber?.id,
      imageUrl: parsed.data.imageUrl,
      caption: parsed.data.caption,
    },
  });
  return NextResponse.json({ ok: true, asset });
}


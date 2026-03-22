import { NextResponse } from "next/server";
import { z } from "zod";

import { prisma } from "@/lib/prisma";
import { computeCommission, resolveFormula } from "@/lib/commission/formula";

const BodySchema = z.object({
  barberSlug: z.string().min(1),
  serviceCents: z.number().int().min(0),
  tipCents: z.number().int().min(0).optional(),
  productCents: z.number().int().min(0).optional(),
});

export async function POST(req: Request) {
  const json = await req.json().catch(() => null);
  const parsed = BodySchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json({ ok: false, error: "invalid_payload" }, { status: 400 });
  }

  const { barberSlug, serviceCents, tipCents, productCents } = parsed.data;
  const barber = await prisma.barber.findUnique({
    where: { slug: barberSlug },
    select: { slug: true, name: true, commissionRate: true, commissionFormula: true },
  });
  if (!barber) {
    return NextResponse.json({ ok: false, error: "unknown_barber" }, { status: 404 });
  }

  const formula = resolveFormula(barber.commissionFormula, barber.commissionRate);
  const result = computeCommission({ formula, serviceCents, tipCents, productCents });
  return NextResponse.json({
    ok: true,
    barber: { slug: barber.slug, name: barber.name },
    formula,
    result,
  });
}


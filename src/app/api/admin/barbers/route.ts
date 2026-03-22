import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { z } from "zod";

import { prisma } from "@/lib/prisma";
import { toSlug } from "@/lib/text/slug";
import { CommissionFormulaSchema, defaultFormulaFromRate } from "@/lib/commission/formula";
import { resolveShopFromRequest } from "@/lib/tenant";

const CreateBarberSchema = z.object({
  name: z.string().min(1),
  slug: z.string().min(1).optional(),
  specialty: z.string().optional(),
  isProctor: z.boolean().optional(),
  commissionRate: z.number().int().min(0).max(10000).default(5000),
  commissionFormula: CommissionFormulaSchema.optional(),
});

export async function GET(req: Request) {
  const { shop } = await resolveShopFromRequest(req);
  const barbers = await prisma.barber.findMany({
    where: { shopId: shop?.id ?? undefined },
    orderBy: { name: "asc" },
    include: { workingHours: { where: { isActive: true }, orderBy: [{ dayOfWeek: "asc" }] } },
  });
  return NextResponse.json({ ok: true, barbers });
}

export async function POST(req: Request) {
  const { shop } = await resolveShopFromRequest(req);
  const json = await req.json().catch(() => null);
  const parsed = CreateBarberSchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json({ ok: false, error: "invalid_payload" }, { status: 400 });
  }
  const data = parsed.data;
  const slug = data.slug ? toSlug(data.slug) : toSlug(data.name);
  if (!slug) {
    return NextResponse.json({ ok: false, error: "invalid_slug" }, { status: 400 });
  }

  try {
    const created = await prisma.barber.create({
      data: {
        name: data.name,
        slug,
        specialty: data.specialty,
        isProctor: data.isProctor ?? false,
        commissionRate: data.commissionRate,
        shopId: shop?.id,
        commissionFormula: (data.commissionFormula ??
          defaultFormulaFromRate(data.commissionRate)) as Prisma.InputJsonValue,
        isActive: true,
      },
    });
    return NextResponse.json({ ok: true, barber: created });
  } catch {
    return NextResponse.json({ ok: false, error: "slug_exists_or_invalid" }, { status: 409 });
  }
}

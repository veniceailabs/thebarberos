import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { z } from "zod";

import { prisma } from "@/lib/prisma";
import { CommissionFormulaSchema } from "@/lib/commission/formula";

const UpdateSchema = z.object({
  name: z.string().min(1).optional(),
  specialty: z.string().nullable().optional(),
  isProctor: z.boolean().optional(),
  isActive: z.boolean().optional(),
  commissionRate: z.number().int().min(0).max(10000).optional(),
  commissionFormula: CommissionFormulaSchema.optional(),
});

export async function PATCH(
  req: Request,
  ctx: { params: Promise<{ slug: string }> },
) {
  const { slug } = await ctx.params;
  const json = await req.json().catch(() => null);
  const parsed = UpdateSchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json({ ok: false, error: "invalid_payload" }, { status: 400 });
  }

  const data = parsed.data;
  const updated = await prisma.barber.update({
    where: { slug },
    data: {
      name: data.name,
      specialty: data.specialty,
      isProctor: data.isProctor,
      isActive: data.isActive,
      commissionRate: data.commissionRate,
      commissionFormula: data.commissionFormula as Prisma.InputJsonValue | undefined,
    },
  });
  return NextResponse.json({ ok: true, barber: updated });
}


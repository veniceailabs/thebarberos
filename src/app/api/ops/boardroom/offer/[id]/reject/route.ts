import { NextResponse } from "next/server";
import { z } from "zod";

import { prisma } from "@/lib/prisma";

const QuerySchema = z.object({
  token: z.string().min(1),
  reason: z.string().optional(),
});

export async function GET(
  req: Request,
  ctx: { params: Promise<{ id: string }> },
) {
  const { id } = await ctx.params;
  const url = new URL(req.url);
  const parsed = QuerySchema.safeParse({
    token: url.searchParams.get("token"),
    reason: url.searchParams.get("reason") ?? undefined,
  });
  if (!parsed.success) {
    return NextResponse.json({ ok: false, error: "invalid_query" }, { status: 400 });
  }

  const offer = await prisma.rescheduleOffer.findUnique({ where: { id } });
  if (!offer) return NextResponse.json({ ok: false, error: "offer_not_found" }, { status: 404 });
  if (offer.clientToken !== parsed.data.token) {
    return NextResponse.json({ ok: false, error: "invalid_token" }, { status: 403 });
  }
  if (offer.status !== "PENDING") {
    return NextResponse.json({ ok: false, error: "offer_not_pending" }, { status: 409 });
  }

  await prisma.rescheduleOffer.update({
    where: { id },
    data: {
      status: "REJECTED",
      rejectedAt: new Date(),
      rejectionReason: parsed.data.reason,
    },
  });

  return NextResponse.json({ ok: true, status: "rejected" });
}


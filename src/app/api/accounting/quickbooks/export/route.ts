import { NextResponse } from "next/server";
import { DateTime } from "luxon";
import { z } from "zod";

import { SHOP_TIME_ZONE } from "@/lib/booking/config";
import { prisma } from "@/lib/prisma";

const QuerySchema = z.object({
  dateFrom: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  dateTo: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
});

export async function GET(req: Request) {
  const url = new URL(req.url);
  const parsed = QuerySchema.safeParse({
    dateFrom: url.searchParams.get("dateFrom") ?? undefined,
    dateTo: url.searchParams.get("dateTo") ?? undefined,
  });
  if (!parsed.success) {
    return NextResponse.json({ ok: false, error: "invalid_query" }, { status: 400 });
  }

  const from = parsed.data.dateFrom
    ? DateTime.fromISO(parsed.data.dateFrom, { zone: SHOP_TIME_ZONE }).startOf("day")
    : DateTime.now().setZone(SHOP_TIME_ZONE).startOf("month");
  const to = parsed.data.dateTo
    ? DateTime.fromISO(parsed.data.dateTo, { zone: SHOP_TIME_ZONE }).endOf("day")
    : DateTime.now().setZone(SHOP_TIME_ZONE).endOf("day");

  const rows = await prisma.transaction.findMany({
    where: { createdAt: { gte: from.toJSDate(), lte: to.toJSDate() } },
    orderBy: { createdAt: "asc" },
  });
  const csv = [
    "date,type,amount_cents,currency,provider,provider_id",
    ...rows.map(
      (r) =>
        `${r.createdAt.toISOString()},${r.type},${r.amountCents},${r.currency},${r.provider},${
          r.providerId ?? ""
        }`,
    ),
  ].join("\n");

  return new NextResponse(csv, {
    status: 200,
    headers: {
      "content-type": "text/csv; charset=utf-8",
      "content-disposition": `attachment; filename="hom-transactions-${from.toISODate()}-${to.toISODate()}.csv"`,
    },
  });
}


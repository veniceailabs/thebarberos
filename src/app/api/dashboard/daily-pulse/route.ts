import { NextResponse } from "next/server";
import { z } from "zod";

import { dailyPulse } from "@/lib/dashboard/metrics";

const QuerySchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
});

export async function GET(req: Request) {
  const url = new URL(req.url);
  const parsed = QuerySchema.safeParse({ date: url.searchParams.get("date") ?? undefined });
  if (!parsed.success) {
    return NextResponse.json({ ok: false, error: "invalid_query" }, { status: 400 });
  }
  const data = await dailyPulse(parsed.data.date);
  return NextResponse.json({ ok: true, ...data });
}


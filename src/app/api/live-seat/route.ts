import { NextResponse } from "next/server";
import { z } from "zod";

import { liveSeatStatus } from "@/lib/dashboard/metrics";

const QuerySchema = z.object({
  at: z.string().optional(),
});

export async function GET(req: Request) {
  const url = new URL(req.url);
  const parsed = QuerySchema.safeParse({ at: url.searchParams.get("at") ?? undefined });
  if (!parsed.success) {
    return NextResponse.json({ ok: false, error: "invalid_query" }, { status: 400 });
  }
  const data = await liveSeatStatus(parsed.data.at);
  return NextResponse.json({ ok: true, ...data });
}


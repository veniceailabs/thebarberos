import { NextResponse } from "next/server";

import { listActiveBarbers } from "@/lib/booking/db";
import { resolveShopFromRequest } from "@/lib/tenant";

export async function GET(req: Request) {
  const { shop } = await resolveShopFromRequest(req);
  const barbers = await listActiveBarbers(shop?.id);
  return NextResponse.json({ ok: true, barbers });
}

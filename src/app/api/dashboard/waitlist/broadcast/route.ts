import { NextResponse } from "next/server";
import { z } from "zod";

import { SeedlingController } from "@/lib/seedlings/controller";

const BodySchema = z.object({
  barberId: z.string().optional(),
  serviceId: z.string().optional(),
  windowStartIso: z.string().min(1),
  windowEndIso: z.string().min(1),
  reason: z.enum(["cancellation", "late_forfeit"]).optional(),
});

export async function POST(req: Request) {
  const json = await req.json().catch(() => null);
  const parsed = BodySchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json({ ok: false, error: "invalid_payload" }, { status: 400 });
  }

  const seedling = new SeedlingController();
  const queued = await seedling.enqueueWaitlistNotify({
    barberId: parsed.data.barberId,
    serviceId: parsed.data.serviceId,
    windowStartIso: parsed.data.windowStartIso,
    windowEndIso: parsed.data.windowEndIso,
    reason: parsed.data.reason ?? "cancellation",
  });

  return NextResponse.json({ ok: true, queued });
}

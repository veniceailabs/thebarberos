import { NextResponse } from "next/server";
import { z } from "zod";

import { SeedlingController } from "@/lib/seedlings/controller";

const BodySchema = z.object({
  appointmentId: z.string().optional(),
});

export async function POST(req: Request) {
  const json = await req.json().catch(() => ({}));
  const parsed = BodySchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json({ ok: false, error: "invalid_payload" }, { status: 400 });
  }
  const seedling = new SeedlingController();
  const queued = await seedling.enqueueLateEnforcement({
    appointmentId: parsed.data.appointmentId,
  });
  return NextResponse.json({ ok: true, queued });
}


import { NextResponse } from "next/server";
import { z } from "zod";

import { SeedlingController } from "@/lib/seedlings/controller";

const BodySchema = z.object({
  message: z.string().min(1),
  dateIso: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
});

export async function POST(req: Request) {
  const json = await req.json().catch(() => null);
  const parsed = BodySchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json({ ok: false, error: "invalid_payload" }, { status: 400 });
  }
  const seedling = new SeedlingController();
  const queued = await seedling.enqueueMassText({
    message: parsed.data.message,
    dateIso: parsed.data.dateIso,
  });
  return NextResponse.json({ ok: true, queued });
}


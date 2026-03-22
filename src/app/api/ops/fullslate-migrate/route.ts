import { NextResponse } from "next/server";
import { z } from "zod";

import { SeedlingController } from "@/lib/seedlings/controller";

const BodySchema = z.object({
  csvUrl: z.string().url().optional(),
});

export async function POST(req: Request) {
  const json = await req.json().catch(() => ({}));
  const parsed = BodySchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json({ ok: false, error: "invalid_payload" }, { status: 400 });
  }
  const seedling = new SeedlingController();
  const queued = await seedling.enqueueFullSlateImport({ csvUrl: parsed.data.csvUrl });
  return NextResponse.json({ ok: true, queued });
}


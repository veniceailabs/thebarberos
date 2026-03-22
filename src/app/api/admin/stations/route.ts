import { NextResponse } from "next/server";
import { z } from "zod";

import { prisma } from "@/lib/prisma";

const BodySchema = z.object({
  code: z.string().min(1),
  name: z.string().min(1),
  health: z.enum(["HEALTHY", "WARNING", "MAINTENANCE", "OUT_OF_SERVICE"]).optional(),
  notes: z.string().optional(),
  lastServicedAt: z.string().optional(),
  nextServiceDueAt: z.string().optional(),
  isActive: z.boolean().optional(),
});

export async function GET() {
  const stations = await prisma.station.findMany({ orderBy: { code: "asc" } });
  return NextResponse.json({ ok: true, stations });
}

export async function POST(req: Request) {
  const json = await req.json().catch(() => null);
  const parsed = BodySchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json({ ok: false, error: "invalid_payload" }, { status: 400 });
  }
  const d = parsed.data;
  const station = await prisma.station.create({
    data: {
      code: d.code,
      name: d.name,
      health: d.health ?? "HEALTHY",
      notes: d.notes,
      lastServicedAt: d.lastServicedAt ? new Date(d.lastServicedAt) : undefined,
      nextServiceDueAt: d.nextServiceDueAt ? new Date(d.nextServiceDueAt) : undefined,
      isActive: d.isActive ?? true,
    },
  });
  return NextResponse.json({ ok: true, station });
}


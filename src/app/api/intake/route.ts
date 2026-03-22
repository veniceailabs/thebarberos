import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { z } from "zod";
import { randomUUID } from "crypto";

import { SeedlingController } from "@/lib/seedlings/controller";
import { prisma } from "@/lib/prisma";

const IntakeSchema = z.object({
  source: z
    .enum(["fullslate", "frontend", "kiosk", "unknown"])
    .default("unknown"),
  client: z
    .object({
      name: z.string().min(1).optional(),
      phone: z.string().min(7).optional(),
      email: z.string().email().optional(),
    })
    .default({}),
  styleProfile: z
    .object({
      hairTexture: z.string().min(1).optional(),
      chairPreference: z.enum(["quiet", "social"]).optional(),
      beveragePreference: z.string().min(1).optional(),
      notes: z.string().optional(),
    })
    .optional(),
  legacy: z
    .object({
      externalId: z.string().optional(),
      raw: z.unknown().optional(),
    })
    .optional(),
});

export async function POST(req: Request) {
  const json = await req.json().catch(() => null);
  const parsed = IntakeSchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json(
      { ok: false, error: "invalid_payload" },
      { status: 400 },
    );
  }

  const controller = new SeedlingController();
  const queued = await controller.enqueueIntake(parsed.data);

  let clientId: string | null = null;
  const hasIdentity = parsed.data.client.phone || parsed.data.client.email;
  if (hasIdentity) {
    const existing = await prisma.client.findFirst({
      where: {
        OR: [
          ...(parsed.data.client.phone ? [{ phone: parsed.data.client.phone }] : []),
          ...(parsed.data.client.email ? [{ email: parsed.data.client.email }] : []),
        ],
      },
    });
    const profile: Record<string, string> = {};
    if (parsed.data.styleProfile?.hairTexture) {
      profile.hairTexture = parsed.data.styleProfile.hairTexture;
    }
    if (parsed.data.styleProfile?.chairPreference) {
      profile.chairPreference = parsed.data.styleProfile.chairPreference;
    }
    if (parsed.data.styleProfile?.beveragePreference) {
      profile.beveragePreference = parsed.data.styleProfile.beveragePreference;
    }

    const record = existing
      ? await prisma.client.update({
          where: { id: existing.id },
          data: {
            name: parsed.data.client.name || existing.name,
            phone: parsed.data.client.phone || existing.phone,
            email: parsed.data.client.email || existing.email,
            gdGlobalId: existing.gdGlobalId || `gd_${randomUUID()}`,
            preferences:
              Object.keys(profile).length > 0
                ? ({
                    ...(typeof existing.preferences === "object" &&
                    existing.preferences !== null
                      ? (existing.preferences as Record<string, unknown>)
                      : {}),
                    ...profile,
                  } as Prisma.InputJsonValue)
                : undefined,
          },
          select: { id: true },
        })
      : await prisma.client.create({
          data: {
            name: parsed.data.client.name,
            phone: parsed.data.client.phone,
            email: parsed.data.client.email,
            gdGlobalId: `gd_${randomUUID()}`,
            preferences:
              Object.keys(profile).length > 0
                ? (profile as Prisma.InputJsonValue)
                : Prisma.JsonNull,
          },
          select: { id: true },
        });
    clientId = record.id;
  }

  return NextResponse.json({
    ok: true,
    queued,
    clientId,
  });
}

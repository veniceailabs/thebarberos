import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { DateTime } from "luxon";
import { Prisma } from "@prisma/client";
import { z } from "zod";
import { randomUUID } from "crypto";

import { BUFFER_MIN, LEAD_TIME_MIN, SHOP_TIME_ZONE } from "@/lib/booking/config";
import { getBarberBySlug } from "@/lib/booking/db";
import { policyCookieName, verifyPolicyAcceptance } from "@/lib/policy";
import { prisma } from "@/lib/prisma";
import { getServiceByIdFromDb } from "@/lib/services-db";
import { SeedlingController } from "@/lib/seedlings/controller";
import { serializeAppointmentNotes } from "@/lib/revenue-engine";
import { coercePolicySettings, resolveShopFromRequest } from "@/lib/tenant";

const BodySchema = z.object({
  serviceId: z.string().min(1),
  barberSlug: z.string().min(1),
  startIso: z.string().min(1),
  client: z.object({
    name: z.string().min(1),
    phone: z.string().min(7),
    email: z.string().email().optional(),
  }),
  styleProfile: z
    .object({
      hairTexture: z.string().optional(),
      chairPreference: z.enum(["quiet", "social"]).optional(),
      beveragePreference: z.string().optional(),
    })
    .optional(),
  upsells: z
    .array(
      z.object({
        id: z.string().min(1),
        label: z.string().min(1),
        priceCents: z.number().int().min(0),
      }),
    )
    .optional(),
});

export async function POST(req: Request) {
  const { shop } = await resolveShopFromRequest(req);
  const policy = coercePolicySettings(shop?.policySettings ?? shop?.settings ?? null);
  const effectiveLeadTimeMin = policy.leadTimeMinutes || LEAD_TIME_MIN;
  const effectiveBufferMin = policy.bufferMinutes || BUFFER_MIN;
  const json = await req.json().catch(() => null);
  const parsed = BodySchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json({ ok: false, error: "invalid_payload" }, { status: 400 });
  }

  const { serviceId, barberSlug, startIso, client, styleProfile, upsells = [] } = parsed.data;
  const service = await getServiceByIdFromDb(serviceId);
  if (!service || !service.isActive || (shop?.id && service.shopId && service.shopId !== shop.id)) {
    return NextResponse.json({ ok: false, error: "unknown_service" }, { status: 404 });
  }

  // Strict policy must be accepted (server-side signed cookie check).
  const cookieStore = await cookies();
  const value = cookieStore.get(policyCookieName(serviceId))?.value;
  if (!verifyPolicyAcceptance(serviceId, value)) {
    return NextResponse.json({ ok: false, error: "policy_not_accepted" }, { status: 403 });
  }

  const barber = await getBarberBySlug(barberSlug, shop?.id);
  if (!barber || !barber.isActive) {
    return NextResponse.json({ ok: false, error: "unknown_barber" }, { status: 404 });
  }

  const start = DateTime.fromISO(startIso, { zone: SHOP_TIME_ZONE });
  if (!start.isValid) {
    return NextResponse.json({ ok: false, error: "invalid_start" }, { status: 400 });
  }

  // Hard rule: cannot book less than 1 hour ahead.
  const leadGate = DateTime.now()
    .setZone(SHOP_TIME_ZONE)
    .plus({ minutes: effectiveLeadTimeMin });
  if (start < leadGate) {
    return NextResponse.json({ ok: false, error: "lead_time_violation" }, { status: 409 });
  }

  const serviceEnd = start.plus({ minutes: service.durationMin });
  const endWithBuffer = serviceEnd.plus({ minutes: effectiveBufferMin });

  // Availability conflict check at write-time (server-side safety).
  const overlap = await prisma.appointment.findFirst({
    where: {
      barberId: barber.id,
      status: { in: ["BOOKED", "CHECKED_IN", "IN_CHAIR", "COMPLETED"] },
      AND: [
        { startAt: { lt: endWithBuffer.toJSDate() } },
        { endAt: { gt: start.toJSDate() } },
      ],
    },
    select: { id: true },
  });
  if (overlap) {
    return NextResponse.json({ ok: false, error: "slot_unavailable" }, { status: 409 });
  }

  const created = await prisma.$transaction(async (tx) => {
    const existing = await tx.client.findFirst({
      where: {
        OR: [
          ...(client.phone ? [{ phone: client.phone }] : []),
          ...(client.email ? [{ email: client.email }] : []),
        ],
      },
    });

    const mergedPreferences: Record<string, unknown> = {};
    if (styleProfile?.chairPreference)
      mergedPreferences.chairPreference = styleProfile.chairPreference;
    if (styleProfile?.beveragePreference)
      mergedPreferences.beveragePreference = styleProfile.beveragePreference;
    if (styleProfile?.hairTexture) mergedPreferences.hairTexture = styleProfile.hairTexture;
    if (upsells.length > 0) {
      mergedPreferences.favoriteUpsellId = upsells[0]?.id;
      mergedPreferences.preferredUpsellId = upsells[0]?.id;
      mergedPreferences.upsells = upsells.map((u) => ({
        id: u.id,
        label: u.label,
        priceCents: u.priceCents,
      }));
    }

    const clientRecord = existing
      ? await tx.client.update({
          where: { id: existing.id },
          data: {
            name: client.name || existing.name,
            phone: client.phone || existing.phone,
            email: client.email || existing.email,
            gdGlobalId: existing.gdGlobalId || `gd_${randomUUID()}`,
            preferences:
              Object.keys(mergedPreferences).length > 0
                ? ({
                    ...(typeof existing.preferences === "object" &&
                    existing.preferences !== null
                      ? (existing.preferences as Record<string, unknown>)
                      : {}),
                    ...mergedPreferences,
                  } as Prisma.InputJsonValue)
                : undefined,
          },
        })
      : await tx.client.create({
          data: {
            name: client.name,
            phone: client.phone,
            email: client.email,
            gdGlobalId: `gd_${randomUUID()}`,
            preferences:
              Object.keys(mergedPreferences).length > 0
                ? (mergedPreferences as Prisma.InputJsonValue)
                : Prisma.JsonNull,
            notes: undefined,
          },
        });

    const appointment = await tx.appointment.create({
        data: {
          shopId: shop?.id,
          barberId: barber.id,
          clientId: clientRecord.id,
          serviceId: service.id,
          startAt: start.toJSDate(),
          endAt: endWithBuffer.toJSDate(),
          notes: serializeAppointmentNotes({
            source: "checkout",
            upsells,
          }) || undefined,
        },
      select: { id: true, clientId: true },
    });

    if (!clientRecord.theUsualServiceId) {
      await tx.client.update({
        where: { id: clientRecord.id },
        data: { theUsualServiceId: service.id },
      });
    }

    return appointment;
  });

  if (client.phone) {
    const seedling = new SeedlingController();
    await seedling.enqueueSms({
      to: client.phone,
      body: `Barber OS booked you for ${service.name} with ${barber.name}. We’ll keep your chair moving and send your usual rebook timing automatically.`,
    });
  }

  return NextResponse.json({ ok: true, appointmentId: created.id, clientId: created.clientId });
}

import { NextResponse } from "next/server";
import { DateTime } from "luxon";
import { z } from "zod";

import { SHOP_TIME_ZONE, BUFFER_MIN, LEAD_TIME_MIN } from "@/lib/booking/config";
import { computeAvailabilityForBarberFromDb } from "@/lib/booking/jcurve";
import { getServiceByIdFromDb, minServiceDurationFromDb } from "@/lib/services-db";
import { coercePolicySettings, resolveShopFromRequest } from "@/lib/tenant";

const QuerySchema = z.object({
  barberId: z.string().min(1),
  serviceId: z.string().min(1),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/), // YYYY-MM-DD
});

export async function GET(req: Request) {
  const { shop } = await resolveShopFromRequest(req);
  const policy = coercePolicySettings(shop?.policySettings ?? shop?.settings ?? null);
  const bufferMin = policy.bufferMinutes || BUFFER_MIN;
  const leadTimeMin = policy.leadTimeMinutes || LEAD_TIME_MIN;
  const url = new URL(req.url);
  const parsed = QuerySchema.safeParse({
    barberId: url.searchParams.get("barberId"),
    serviceId: url.searchParams.get("serviceId"),
    date: url.searchParams.get("date"),
  });
  if (!parsed.success) {
    return NextResponse.json({ ok: false, error: "invalid_query" }, { status: 400 });
  }

  const { barberId, serviceId, date } = parsed.data;
  const service = await getServiceByIdFromDb(serviceId);
  if (!service || !service.isActive || (shop?.id && service.shopId && service.shopId !== shop.id)) {
    return NextResponse.json({ ok: false, error: "unknown_service" }, { status: 404 });
  }

  const minServiceDuration = await minServiceDurationFromDb();
  if (!minServiceDuration) {
    return NextResponse.json({ ok: false, error: "services_not_seeded" }, { status: 500 });
  }
  const minBookableBlockMin = minServiceDuration + bufferMin;

  const computed = await computeAvailabilityForBarberFromDb({
    barberSlug: barberId,
    isoDate: date,
    shopId: shop?.id,
    serviceDurationMin: service.durationMin,
    bufferMin,
    leadTimeMin,
    minBookableBlockMin,
  });
  if (!computed) {
    return NextResponse.json({ ok: false, error: "barber_closed" }, { status: 404 });
  }

  const slots = computed.slots.slice(0, 80);

  return NextResponse.json({
    ok: true,
    barberId,
    serviceId,
    date,
    tz: SHOP_TIME_ZONE,
    bufferMin,
    leadTimeMin,
    // For UI display
    window: {
      startIso: DateTime.fromMillis(computed.window.start.toMillis(), {
        zone: SHOP_TIME_ZONE,
      }).toISO(),
      endIso: DateTime.fromMillis(computed.window.end.toMillis(), {
        zone: SHOP_TIME_ZONE,
      }).toISO(),
    },
    slots,
  });
}

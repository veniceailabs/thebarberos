import { Prisma } from "@prisma/client";
import { NextResponse } from "next/server";
import { z } from "zod";

import { prisma } from "@/lib/prisma";
import { jsonTheme, resolveShopFromRequest } from "@/lib/tenant";
import { coercePolicySettings, themeFromShop } from "@/lib/tenant";

const UpdateSchema = z.object({
  name: z.string().min(1).optional(),
  primaryColor: z.string().min(4).optional(),
  secondaryColor: z.string().min(4).optional(),
  logoUrl: z.string().url().or(z.literal("")).optional(),
  lateGraceMinutes: z.number().int().min(0).optional(),
  leadTimeMinutes: z.number().int().min(0).optional(),
  bufferMinutes: z.number().int().min(0).optional(),
  jCurveEnabled: z.boolean().optional(),
});

export async function GET(req: Request) {
  const { shop } = await resolveShopFromRequest(req);
  if (!shop) {
    return NextResponse.json({ ok: false, error: "shop_not_found" }, { status: 404 });
  }
  const theme = themeFromShop(shop);
  const policy = coercePolicySettings(shop.policySettings ?? shop.settings ?? null);
  return NextResponse.json({
    ok: true,
    shop: {
      id: shop.id,
      slug: shop.slug,
      name: shop.name,
      theme,
      policy,
    },
  });
}

export async function PATCH(req: Request) {
  const { shop } = await resolveShopFromRequest(req);
  if (!shop) {
    return NextResponse.json({ ok: false, error: "shop_not_found" }, { status: 404 });
  }

  const json = await req.json().catch(() => null);
  const parsed = UpdateSchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json({ ok: false, error: "invalid_payload" }, { status: 400 });
  }

  const nextPolicy = {
    ...coercePolicySettings(shop.policySettings ?? shop.settings ?? null),
    ...(typeof parsed.data.lateGraceMinutes === "number"
      ? { lateGraceMinutes: parsed.data.lateGraceMinutes }
      : {}),
    ...(typeof parsed.data.leadTimeMinutes === "number"
      ? { leadTimeMinutes: parsed.data.leadTimeMinutes }
      : {}),
    ...(typeof parsed.data.bufferMinutes === "number"
      ? { bufferMinutes: parsed.data.bufferMinutes }
      : {}),
    ...(typeof parsed.data.jCurveEnabled === "boolean"
      ? { jCurveEnabled: parsed.data.jCurveEnabled }
      : {}),
  };

  const nextTheme = jsonTheme({
    obsidian: themeFromShop(shop).obsidian,
    primary: parsed.data.primaryColor || shop.primaryColor || themeFromShop(shop).primary,
    secondary: parsed.data.secondaryColor || shop.secondaryColor || themeFromShop(shop).secondary,
    white: themeFromShop(shop).white,
    logoUrl:
      parsed.data.logoUrl === ""
        ? undefined
        : parsed.data.logoUrl || themeFromShop(shop).logoUrl || undefined,
    name: parsed.data.name || shop.name,
  });

  const updated = await prisma.shop.update({
    where: { id: shop.id },
    data: {
      name: parsed.data.name ?? shop.name,
      primaryColor: parsed.data.primaryColor ?? shop.primaryColor,
      secondaryColor: parsed.data.secondaryColor ?? shop.secondaryColor,
      logoUrl:
        parsed.data.logoUrl !== undefined
          ? parsed.data.logoUrl || null
          : shop.logoUrl,
      theme: nextTheme as Prisma.InputJsonValue,
      policySettings: nextPolicy as Prisma.InputJsonValue,
    },
  });

  return NextResponse.json({ ok: true, shop: updated });
}

import { NextResponse } from "next/server";

import {
  DEFAULT_POLICY_SETTINGS,
  DEFAULT_THEME,
  coercePolicySettings,
  resolveShopFromRequest,
  themeFromShop,
} from "@/lib/tenant";

export async function GET(req: Request) {
  let slug = "barber-os";
  let shop = null;
  try {
    const resolved = await resolveShopFromRequest(req);
    slug = resolved.slug;
    shop = resolved.shop;
  } catch {
    shop = null;
  }
  if (!shop) {
    return NextResponse.json({
      ok: true,
      slug,
      source: "default",
      theme: DEFAULT_THEME,
      policySettings: DEFAULT_POLICY_SETTINGS,
    });
  }
  return NextResponse.json({
    ok: true,
    slug: shop.slug,
    source: "shop",
    theme: themeFromShop(shop),
    name: shop.name,
    logoUrl: shop.logoUrl,
    policySettings: coercePolicySettings(shop.policySettings ?? shop.settings ?? null),
  });
}

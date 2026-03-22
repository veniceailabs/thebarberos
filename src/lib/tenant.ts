import { Prisma } from "@prisma/client";

import { prisma } from "@/lib/prisma";
import {
  DEFAULT_POLICY_SETTINGS,
  DEFAULT_SHOP_SLUG,
  DEFAULT_THEME,
  normalizeLogoUrl,
  type ShopPolicySettings,
  type ShopTheme,
} from "@/lib/tenant-shared";
export {
  DEFAULT_POLICY_SETTINGS,
  DEFAULT_SHOP_SLUG,
  DEFAULT_THEME,
  type ShopPolicySettings,
  type ShopTheme,
};

const RESERVED_SUBDOMAINS = new Set(["www", "app", "api"]);

function inferShopSlugFromHost(rawHost?: string | null) {
  const host = (rawHost || "").split(":")[0].trim().toLowerCase();
  if (!host) return null;
  if (host === "localhost" || host.endsWith(".localhost")) return null;

  const parts = host.split(".");
  if (parts.length < 3) return null;
  const subdomain = parts[0];
  if (!subdomain || RESERVED_SUBDOMAINS.has(subdomain)) return null;
  return subdomain;
}

export function getRequestedShopSlug(req: Request) {
  const url = new URL(req.url);
  const cookies = req.headers.get("cookie") || "";
  const cookieMatch = cookies.match(/(?:^|;\s*)gd_shop=([^;]+)/i);
  const cookieShop = cookieMatch?.[1] ? decodeURIComponent(cookieMatch[1]) : null;
  const hostShop = inferShopSlugFromHost(req.headers.get("host"));

  return (
    url.searchParams.get("shop") ||
    req.headers.get("x-shop") ||
    req.headers.get("x-tenant") ||
    cookieShop ||
    hostShop ||
    DEFAULT_SHOP_SLUG
  )
    .trim()
    .toLowerCase();
}

export async function getShopBySlug(slug: string) {
  return prisma.shop.findUnique({ where: { slug } });
}

export async function resolveShopFromRequest(req: Request) {
  const slug = getRequestedShopSlug(req);
  const shop = await getShopBySlug(slug);
  return { slug, shop };
}

export function coerceTheme(input: unknown): ShopTheme {
  if (!input || typeof input !== "object") return DEFAULT_THEME;
  const raw = input as Record<string, unknown>;
  return {
    obsidian: typeof raw.obsidian === "string" ? raw.obsidian : DEFAULT_THEME.obsidian,
    primary: typeof raw.primary === "string" ? raw.primary : DEFAULT_THEME.primary,
    secondary: typeof raw.secondary === "string" ? raw.secondary : DEFAULT_THEME.secondary,
    white: typeof raw.white === "string" ? raw.white : DEFAULT_THEME.white,
    logoUrl:
      typeof raw.logoUrl === "string"
        ? normalizeLogoUrl(raw.logoUrl)
        : DEFAULT_THEME.logoUrl,
    name: typeof raw.name === "string" ? raw.name : DEFAULT_THEME.name,
  };
}

export function themeFromShop(shop: {
  name: string;
  logoUrl: string | null;
  primaryColor?: string | null;
  secondaryColor?: string | null;
  theme?: unknown;
}): ShopTheme {
  const themed = coerceTheme(shop.theme);
  return {
    ...themed,
    name: shop.name || themed.name,
    logoUrl: normalizeLogoUrl(shop.logoUrl) || themed.logoUrl,
    primary: shop.primaryColor || themed.primary,
    secondary: shop.secondaryColor || themed.secondary || DEFAULT_THEME.secondary,
  };
}

export function coercePolicySettings(input: unknown): ShopPolicySettings {
  if (!input || typeof input !== "object") return DEFAULT_POLICY_SETTINGS;
  const raw = input as Record<string, unknown>;
  return {
    lateGraceMinutes:
      typeof raw.lateGraceMinutes === "number" && Number.isFinite(raw.lateGraceMinutes)
        ? Math.max(0, Math.round(raw.lateGraceMinutes))
        : DEFAULT_POLICY_SETTINGS.lateGraceMinutes,
    leadTimeMinutes:
      typeof raw.leadTimeMinutes === "number" && Number.isFinite(raw.leadTimeMinutes)
        ? Math.max(0, Math.round(raw.leadTimeMinutes))
        : DEFAULT_POLICY_SETTINGS.leadTimeMinutes,
    bufferMinutes:
      typeof raw.bufferMinutes === "number" && Number.isFinite(raw.bufferMinutes)
        ? Math.max(0, Math.round(raw.bufferMinutes))
        : DEFAULT_POLICY_SETTINGS.bufferMinutes,
    jCurveEnabled:
      typeof raw.jCurveEnabled === "boolean"
        ? raw.jCurveEnabled
        : DEFAULT_POLICY_SETTINGS.jCurveEnabled,
  };
}

export function jsonTheme(theme: ShopTheme): Prisma.InputJsonValue {
  return {
    obsidian: theme.obsidian,
    primary: theme.primary,
    secondary: theme.secondary,
    white: theme.white,
    logoUrl: theme.logoUrl,
    name: theme.name,
  } as Prisma.InputJsonValue;
}

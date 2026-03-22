import { cookies, headers } from "next/headers";

import { prisma } from "@/lib/prisma";
import { DEFAULT_SHOP_SLUG } from "@/lib/tenant-shared";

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

export async function resolveDashboardShop() {
  try {
    const cookieStore = await cookies();
    const headerStore = await headers();
    const cookieShop = cookieStore.get("gd_shop")?.value ?? null;
    const hostShop = inferShopSlugFromHost(headerStore.get("host"));
    const slug = (cookieShop || hostShop || DEFAULT_SHOP_SLUG).trim().toLowerCase();
    const shop = await prisma.shop.findUnique({ where: { slug } });
    return { slug, shop };
  } catch {
    return { slug: DEFAULT_SHOP_SLUG, shop: null };
  }
}

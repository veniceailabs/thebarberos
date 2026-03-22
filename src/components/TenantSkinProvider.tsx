"use client";

import { createContext, useContext, useEffect, useMemo, useState } from "react";

import { DEFAULT_SHOP_SLUG, DEFAULT_THEME, type ShopTheme } from "@/lib/tenant-shared";

type TenantSkinContextType = {
  theme: ShopTheme;
  shopSlug: string;
};

const TenantSkinContext = createContext<TenantSkinContextType>({
  theme: DEFAULT_THEME,
  shopSlug: DEFAULT_SHOP_SLUG,
});

export function useTenantSkin() {
  return useContext(TenantSkinContext);
}

export function TenantSkinProvider({ children }: { children: React.ReactNode }) {
  const [theme, setTheme] = useState<ShopTheme>(DEFAULT_THEME);
  const [shopSlug, setShopSlug] = useState(DEFAULT_SHOP_SLUG);

  useEffect(() => {
    let dead = false;
    async function run() {
      const res = await fetch("/api/public/shop-theme", { cache: "no-store" });
      const json = (await res.json()) as {
        ok: boolean;
        slug?: string;
        theme?: ShopTheme;
      };
      if (!dead && json.ok && json.theme) {
        setTheme(json.theme);
        setShopSlug(json.slug || DEFAULT_SHOP_SLUG);
      }
    }
    void run();
    return () => {
      dead = true;
    };
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    root.style.setProperty("--obsidian", theme.obsidian);
    root.style.setProperty("--master-gold", theme.primary);
    root.style.setProperty("--tenant-secondary", theme.secondary || "#0A0A0A");
    root.style.setProperty("--crisp-white", theme.white);
  }, [theme]);

  const value = useMemo(() => ({ theme, shopSlug }), [theme, shopSlug]);
  return <TenantSkinContext.Provider value={value}>{children}</TenantSkinContext.Provider>;
}

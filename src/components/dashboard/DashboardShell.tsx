"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

import { BrandLogo } from "@/components/BrandLogo";
import { useTenantSkin } from "@/components/TenantSkinProvider";

const sections = [
  { href: "/dashboard#overview", label: "Overview" },
  { href: "/dashboard#chair-flow", label: "Chair Flow" },
  { href: "/dashboard#bookings", label: "Bookings" },
  { href: "/dashboard#clients", label: "Clients" },
  { href: "/dashboard#revenue-engine", label: "Revenue Engine" },
  { href: "/dashboard#waitlist", label: "Waitlist" },
  { href: "/dashboard#team", label: "Barbers" },
  { href: "/dashboard#marketing", label: "Marketing" },
  { href: "/dashboard#products", label: "Products" },
  { href: "/dashboard#settings", label: "Settings" },
];

const deepLinks = [
  { href: "/dashboard/barbers", label: "Team Admin" },
  { href: "/dashboard/clients", label: "Client Admin" },
  { href: "/dashboard/stations", label: "Stations" },
  { href: "/dashboard/proctor", label: "Proctor HUD" },
  { href: "/dashboard/boardroom", label: "Boardroom" },
];

export function DashboardShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { theme, shopSlug } = useTenantSkin();
  const shopName = theme.name || "Shop";

  return (
    <div className="min-h-screen bg-[radial-gradient(circle_at_top_left,rgba(212,175,55,0.12),transparent_28%),linear-gradient(180deg,#050505_0%,#0a0a0a_35%,#060606_100%)] text-crisp-white">
      <div className="mx-auto grid min-h-screen w-full max-w-[1920px] grid-cols-1 lg:grid-cols-[280px_minmax(0,1fr)]">
        <aside className="border-b border-crisp-white/10 bg-obsidian/90 p-5 backdrop-blur-xl lg:border-b-0 lg:border-r">
          <BrandLogo size={56} className="mb-6" />
          <div className="rounded-2xl border border-master-gold/20 bg-master-gold/10 p-4">
            <div className="text-xs uppercase tracking-[0.24em] text-master-gold">
              Operator Layer
            </div>
            <div className="mt-1 text-lg text-crisp-white">{shopName}</div>
            <div className="mt-1 text-sm text-crisp-white/65">
              Barber OS • {shopSlug}
            </div>
          </div>

          <nav className="mt-6 space-y-1">
            {sections.map((item) => {
              const active = pathname === "/dashboard" && item.href === "/dashboard#overview";
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`flex items-center justify-between rounded-xl border px-3 py-2 text-sm transition ${
                    active
                      ? "border-master-gold/40 bg-master-gold/10 text-master-gold"
                      : "border-transparent text-crisp-white/70 hover:border-crisp-white/10 hover:bg-crisp-white/5 hover:text-crisp-white"
                  }`}
                >
                  <span>{item.label}</span>
                  <span className="text-[10px] uppercase tracking-[0.18em] text-crisp-white/35">
                    {item.label === "Overview" ? "Live" : "Section"}
                  </span>
                </Link>
              );
            })}
          </nav>

          <div className="mt-6 rounded-2xl border border-crisp-white/10 bg-crisp-white/5 p-4">
            <div className="text-xs uppercase tracking-[0.2em] text-crisp-white/45">
              Deep Links
            </div>
            <div className="mt-3 space-y-1">
              {deepLinks.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  className="block rounded-lg px-3 py-2 text-sm text-crisp-white/72 hover:bg-crisp-white/5 hover:text-crisp-white"
                >
                  {item.label}
                </Link>
              ))}
            </div>
          </div>
        </aside>

        <main className="min-w-0">
          <header className="flex flex-col gap-4 border-b border-crisp-white/10 bg-obsidian/80 px-5 py-5 backdrop-blur-xl sm:px-8 lg:flex-row lg:items-center lg:justify-between">
            <div>
              <div className="text-xs uppercase tracking-[0.26em] text-master-gold">
                Going Digital • Barber OS
              </div>
              <h1 className="mt-1 text-2xl sm:text-3xl">
                {shopName} Operator Dashboard
              </h1>
            </div>
            <div className="flex flex-wrap items-center gap-2 text-xs text-crisp-white/60">
              <span className="rounded-full border border-master-gold/30 bg-master-gold/10 px-3 py-1 text-master-gold">
                B.O.S.
              </span>
              <span className="rounded-full border border-crisp-white/10 bg-crisp-white/5 px-3 py-1">
                {theme.primary}
              </span>
              <span className="rounded-full border border-crisp-white/10 bg-crisp-white/5 px-3 py-1">
                {pathname}
              </span>
            </div>
          </header>
          <div className="px-5 py-6 sm:px-8">{children}</div>
        </main>
      </div>
    </div>
  );
}

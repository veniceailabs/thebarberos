import Link from "next/link";

import { BrandLogo } from "@/components/BrandLogo";
import { proctorHud } from "@/lib/dashboard/metrics";

export const dynamic = "force-dynamic";

export default async function DashboardProctorPage() {
  let hud: Awaited<ReturnType<typeof proctorHud>> = { date: "", performance: [] };
  try {
    hud = await proctorHud();
  } catch {
    hud = { date: "", performance: [] };
  }
  return (
    <main className="min-h-screen bg-obsidian px-5 py-10 text-crisp-white sm:px-8">
      <div className="mx-auto max-w-5xl">
        <BrandLogo showWordmark={false} size={54} className="mb-3" />
        <Link href="/dashboard" className="font-sans text-sm text-master-gold">
          Back to Dashboard
        </Link>
        <h1 className="mt-2 text-4xl">Barber Revenue HUD</h1>
        <p className="mt-2 font-sans text-sm text-crisp-white/70">
          Real-time oversight of barber pacing, ticket size, rebook rate, and no-show recovery.
        </p>
        <div className="mt-6 space-y-3">
          {hud.performance.map((p) => (
            <div
              key={p.slug}
              className="rounded-xl border border-crisp-white/10 bg-crisp-white/5 px-4 py-3 font-sans"
            >
              <div className="flex items-center justify-between gap-3">
                <div className="text-lg text-crisp-white">{p.barber}</div>
                {p.isProctor ? (
                  <span className="rounded-full border border-master-gold/30 bg-master-gold/10 px-2 py-0.5 text-[10px] uppercase tracking-[0.18em] text-master-gold">
                    Proctor
                  </span>
                ) : null}
              </div>
              <div className="mt-2 grid grid-cols-2 gap-2 text-sm text-crisp-white/70 sm:grid-cols-3">
                <div>Clients: {p.clients}</div>
                <div>Appointments: {p.appointments}</div>
                <div>Revenue: {new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(p.revenueCents / 100)}</div>
                <div>Avg ticket: {new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(p.avgTicketCents / 100)}</div>
                <div>Rebook: {p.rebookRate}%</div>
                <div>No-show: {p.noShowRate}%</div>
              </div>
              <div className="mt-3 text-sm text-crisp-white/70">
                Scheduled: {p.scheduledMin}m • Actual: {p.actualMin}m • Efficiency: {p.efficiency}%
              </div>
            </div>
          ))}
        </div>
      </div>
    </main>
  );
}

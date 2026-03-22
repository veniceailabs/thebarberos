import Link from "next/link";

import { BrandLogo } from "@/components/BrandLogo";
import { LiveSeatBadge } from "@/components/LiveSeatBadge";
import { NexusValueProp } from "@/components/NexusValueProp";
import { ServiceSelection } from "@/components/ServiceSelection";
import { servicesCatalog } from "@/lib/services";

export default function Home() {
  return (
    <div className="min-h-screen bg-obsidian text-crisp-white">
      <main className="mx-auto w-full max-w-6xl px-5 py-10 sm:px-8 sm:py-14">
        <header className="flex flex-col gap-6 lg:flex-row lg:items-start lg:justify-between">
          <div className="flex-1">
            <BrandLogo className="mb-4" />
            <h1 className="mt-4 text-4xl sm:text-5xl">
              Built for every barber chair on the floor.
            </h1>
            <p className="mt-3 max-w-2xl font-sans text-sm leading-6 text-crisp-white/70">
              Barber OS is the barber-first booking platform built for shops that want strict
              policy enforcement, smart scheduling, automated deposits, and waitlist management
              that runs itself.
            </p>
            <div className="mt-4">
              <LiveSeatBadge />
            </div>
          </div>

          <div className="flex w-full max-w-sm flex-col items-end gap-4 lg:pt-2">
            <div className="flex w-full items-center justify-end gap-3">
              <Link
                href="/client/login"
                className="inline-flex min-w-[124px] items-center justify-center whitespace-nowrap rounded-full border border-master-gold/40 bg-master-gold px-4 py-2 text-center font-sans text-xs font-semibold text-obsidian transition hover:bg-master-gold/90"
              >
                Client Login
              </Link>
              <div className="inline-flex items-center gap-2 rounded-full border border-master-gold/25 bg-master-gold/10 px-4 py-2 font-sans text-xs text-master-gold">
                Powered by Going Digital
                <span className="h-1.5 w-1.5 rounded-full bg-master-gold" />
                Barber OS Platform
              </div>
            </div>
            <div className="w-full rounded-2xl border border-crisp-white/10 bg-crisp-white/5 px-5 py-4 font-sans">
              <div className="text-xs text-crisp-white/60">Book Your Service</div>
              <div className="mt-1 text-sm font-semibold text-crisp-white">
                Client-ready booking flow
              </div>
              <div className="mt-1 text-xs text-crisp-white/70">
                Select a service, accept the shop policy, and lock your preferred time.
              </div>
            </div>
          </div>
        </header>

        <div className="mt-10">
          <ServiceSelection categories={servicesCatalog.categories} />
        </div>

        <div className="mt-12">
          <NexusValueProp />
        </div>
      </main>
    </div>
  );
}

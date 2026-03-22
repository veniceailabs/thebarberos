"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";

import { StrictPolicyModal } from "@/components/StrictPolicyModal";
import type { Service, ServiceCategory } from "@/lib/services";

function formatMoney(cents: number) {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
  }).format(cents / 100);
}

function formatDuration(minutes: number) {
  if (minutes < 60) return `${minutes} min`;
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (m === 0) return `${h} hr`;
  return `${h} hr ${m} min`;
}

type ServiceSelectionProps = {
  categories: ServiceCategory[];
};

export function ServiceSelection({ categories }: ServiceSelectionProps) {
  const router = useRouter();
  const [selected, setSelected] = useState<Service | null>(null);
  const [policyOpen, setPolicyOpen] = useState(false);

  const flattened = useMemo(() => {
    const out: Array<{ category: ServiceCategory; service: Service }> = [];
    for (const category of categories) {
      for (const service of category.services) out.push({ category, service });
    }
    return out;
  }, [categories]);

  return (
    <section aria-label="Service selection" className="w-full">
      <div className="flex items-end justify-between gap-4">
        <div>
          <h2 className="text-2xl text-crisp-white sm:text-3xl">Service Menu</h2>
          <p className="mt-2 max-w-2xl font-sans text-sm leading-6 text-crisp-white/70">
            Select your service. You’ll confirm strict policies before checkout.
          </p>
        </div>
        <div className="hidden sm:block rounded-full border border-crisp-white/10 bg-crisp-white/5 px-4 py-2 font-sans text-xs text-crisp-white/70">
          3-click booking flow
        </div>
      </div>

      <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2">
        {flattened.map(({ category, service }) => (
          <article
            key={service.id}
            className="rounded-2xl border border-crisp-white/10 bg-gradient-to-b from-crisp-white/5 to-transparent p-5 shadow-[0_20px_70px_rgba(0,0,0,0.35)]"
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <div className="inline-flex items-center rounded-full border border-master-gold/30 bg-master-gold/10 px-3 py-1 font-sans text-xs text-master-gold">
                  {category.label}
                </div>
                <h3 className="mt-3 text-xl text-crisp-white">{service.name}</h3>
                {service.description ? (
                  <p className="mt-2 font-sans text-sm leading-6 text-crisp-white/70">
                    {service.description}
                  </p>
                ) : null}
              </div>
            </div>

            <div className="mt-4 flex flex-wrap items-center gap-2 font-sans text-xs text-crisp-white/70">
              <span className="rounded-full border border-crisp-white/10 bg-crisp-white/5 px-3 py-1">
                {formatDuration(service.durationMinutes)}
              </span>
              <span className="rounded-full border border-crisp-white/10 bg-crisp-white/5 px-3 py-1">
                Price {formatMoney(service.priceCents)}
              </span>
              <span className="rounded-full border border-crisp-white/10 bg-crisp-white/5 px-3 py-1">
                Deposit {formatMoney(service.depositCents)}
              </span>
            </div>

            <div className="mt-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="font-sans text-xs text-crisp-white/60">
                Booking rules: 1-hour minimum lead time, strict late policy.
              </div>
              <button
                className="h-11 rounded-xl bg-master-gold px-5 text-sm font-semibold text-obsidian hover:brightness-110"
                onClick={() => {
                  setSelected(service);
                  setPolicyOpen(true);
                }}
              >
                Select
              </button>
            </div>
          </article>
        ))}
      </div>

      {selected ? (
        <StrictPolicyModal
          open={policyOpen}
          service={selected}
          onCancel={() => setPolicyOpen(false)}
          onAccept={async () => {
            try {
              setPolicyOpen(false);
              router.push(`/book/time?serviceId=${encodeURIComponent(selected.id)}`);
            } finally {
              // noop
            }
          }}
        />
      ) : null}
    </section>
  );
}

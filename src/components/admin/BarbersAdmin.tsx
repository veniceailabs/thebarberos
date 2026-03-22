"use client";

import { useState } from "react";

type Barber = {
  slug: string;
  name: string;
  specialty: string | null;
  isProctor: boolean;
  commissionRate: number;
  commissionFormula: unknown;
  isActive: boolean;
};

function formatMoney(cents: number) {
  return new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(
    cents / 100,
  );
}

export function BarbersAdmin({ initialBarbers }: { initialBarbers: Barber[] }) {
  const [barbers, setBarbers] = useState<Barber[]>(initialBarbers);
  const [message, setMessage] = useState<string>("");
  const [preview, setPreview] = useState<string>("");

  async function load() {
    const res = await fetch("/api/admin/barbers");
    const json = (await res.json()) as { ok: boolean; barbers: Barber[] };
    if (json.ok) setBarbers(json.barbers);
  }

  return (
    <div className="space-y-6">
      <section className="rounded-2xl border border-crisp-white/10 bg-crisp-white/5 p-6 font-sans">
        <h2 className="text-lg font-semibold text-crisp-white">Add Barber</h2>
        <form
          className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2"
          onSubmit={async (e) => {
            e.preventDefault();
            setMessage("");
            const fd = new FormData(e.currentTarget);
            const body = {
              name: String(fd.get("name") || ""),
              slug: String(fd.get("slug") || "") || undefined,
              specialty: String(fd.get("specialty") || "") || undefined,
              commissionRate: Number(fd.get("commissionRate") || 5000),
              commissionFormula: {
                version: 1,
                barberServicePercent: Number(fd.get("barberServicePercent") || 50),
                barberTipPercent: Number(fd.get("barberTipPercent") || 100),
                shopFixedFeeCents: Number(fd.get("shopFixedFeeCents") || 0),
                productBarberPercent: Number(fd.get("productBarberPercent") || 0),
              },
            };
            const res = await fetch("/api/admin/barbers", {
              method: "POST",
              headers: { "content-type": "application/json" },
              body: JSON.stringify(body),
            });
            const json = (await res.json()) as { ok: boolean; error?: string };
            if (!json.ok) {
              setMessage(`Error: ${json.error ?? "failed"}`);
              return;
            }
            setMessage("Barber created.");
            (e.target as HTMLFormElement).reset();
            await load();
          }}
        >
          <input
            name="name"
            required
            placeholder="Name"
            className="h-11 rounded-xl border border-crisp-white/10 bg-obsidian px-3 text-sm"
          />
          <input
            name="slug"
            placeholder="Slug (optional)"
            className="h-11 rounded-xl border border-crisp-white/10 bg-obsidian px-3 text-sm"
          />
          <input
            name="specialty"
            placeholder="Specialty"
            className="h-11 rounded-xl border border-crisp-white/10 bg-obsidian px-3 text-sm"
          />
          <input
            name="commissionRate"
            type="number"
            defaultValue={5000}
            placeholder="Commission rate (bp)"
            className="h-11 rounded-xl border border-crisp-white/10 bg-obsidian px-3 text-sm"
          />
          <input
            name="barberServicePercent"
            type="number"
            defaultValue={50}
            placeholder="Service % to barber"
            className="h-11 rounded-xl border border-crisp-white/10 bg-obsidian px-3 text-sm"
          />
          <input
            name="barberTipPercent"
            type="number"
            defaultValue={100}
            placeholder="Tip % to barber"
            className="h-11 rounded-xl border border-crisp-white/10 bg-obsidian px-3 text-sm"
          />
          <input
            name="shopFixedFeeCents"
            type="number"
            defaultValue={0}
            placeholder="Shop fixed fee (cents)"
            className="h-11 rounded-xl border border-crisp-white/10 bg-obsidian px-3 text-sm"
          />
          <input
            name="productBarberPercent"
            type="number"
            defaultValue={0}
            placeholder="Product % to barber"
            className="h-11 rounded-xl border border-crisp-white/10 bg-obsidian px-3 text-sm"
          />
          <button
            type="submit"
            className="h-11 rounded-xl bg-master-gold px-5 text-sm font-semibold text-obsidian sm:col-span-2"
          >
            Create Barber
          </button>
        </form>
        {message ? <p className="mt-3 text-sm text-master-gold">{message}</p> : null}
      </section>

      <section className="rounded-2xl border border-crisp-white/10 bg-crisp-white/5 p-6 font-sans">
        <h2 className="text-lg font-semibold text-crisp-white">Commission Preview</h2>
        <form
          className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-4"
          onSubmit={async (e) => {
            e.preventDefault();
            setPreview("");
            const fd = new FormData(e.currentTarget);
            const body = {
              barberSlug: String(fd.get("barberSlug") || ""),
              serviceCents: Number(fd.get("serviceCents") || 0),
              tipCents: Number(fd.get("tipCents") || 0),
              productCents: Number(fd.get("productCents") || 0),
            };
            const res = await fetch("/api/admin/commission/preview", {
              method: "POST",
              headers: { "content-type": "application/json" },
              body: JSON.stringify(body),
            });
            const json = (await res.json()) as
              | {
                  ok: true;
                  result: { barberCents: number; shopCents: number; grossCents: number };
                }
              | { ok: false; error?: string };
            if (!json.ok) {
              setPreview(`Error: ${json.error ?? "failed"}`);
              return;
            }
            setPreview(
              `Gross ${formatMoney(json.result.grossCents)} | Barber ${formatMoney(
                json.result.barberCents,
              )} | Shop ${formatMoney(json.result.shopCents)}`,
            );
          }}
        >
          <select
            name="barberSlug"
            className="h-11 rounded-xl border border-crisp-white/10 bg-obsidian px-3 text-sm"
            required
          >
            <option value="">Barber</option>
            {barbers.map((b) => (
              <option key={b.slug} value={b.slug}>
                {b.name}
              </option>
            ))}
          </select>
          <input
            name="serviceCents"
            type="number"
            defaultValue={6000}
            className="h-11 rounded-xl border border-crisp-white/10 bg-obsidian px-3 text-sm"
          />
          <input
            name="tipCents"
            type="number"
            defaultValue={1000}
            className="h-11 rounded-xl border border-crisp-white/10 bg-obsidian px-3 text-sm"
          />
          <input
            name="productCents"
            type="number"
            defaultValue={0}
            className="h-11 rounded-xl border border-crisp-white/10 bg-obsidian px-3 text-sm"
          />
          <button
            type="submit"
            className="h-11 rounded-xl bg-master-gold px-5 text-sm font-semibold text-obsidian sm:col-span-4"
          >
            Preview Split
          </button>
        </form>
        {preview ? <p className="mt-3 text-sm text-crisp-white/85">{preview}</p> : null}
      </section>

      <section className="rounded-2xl border border-crisp-white/10 bg-crisp-white/5 p-6 font-sans">
        <h2 className="text-lg font-semibold text-crisp-white">Current Barbers</h2>
        <div className="mt-4 space-y-2">
          {barbers.map((b) => (
            <div
              key={b.slug}
              className="rounded-xl border border-crisp-white/10 bg-obsidian/70 px-4 py-3 text-sm"
            >
              <span className="font-semibold text-crisp-white">{b.name}</span>
              <span className="ml-2 text-crisp-white/60">({b.slug})</span>
              <span className="ml-2 text-crisp-white/70">
                {b.specialty ? `• ${b.specialty}` : ""}
              </span>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

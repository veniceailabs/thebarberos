"use client";

import { useEffect, useMemo, useState } from "react";
import type { Service } from "@/lib/services";
import type { UpsellOption } from "@/lib/revenue-engine";

function formatMoney(cents: number) {
  return new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(
    cents / 100,
  );
}

export function CheckoutConfirm({
  service,
  serviceId,
  barberSlug,
  startIso,
  suggestedUpsells,
  upsellHeading,
  upsellRationale,
}: {
  service: Service;
  serviceId: string;
  barberSlug: string;
  startIso: string;
  suggestedUpsells: UpsellOption[];
  upsellHeading: string;
  upsellRationale: string;
}) {
  const [pending, setPending] = useState(false);
  const [ok, setOk] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [beverage, setBeverage] = useState("");
  const [hairTexture, setHairTexture] = useState("");
  const [chairPreference, setChairPreference] = useState("");
  const [upsellState, setUpsellState] = useState<{
    heading: string;
    rationale: string;
    options: UpsellOption[];
  }>({
    heading: upsellHeading,
    rationale: upsellRationale,
    options: suggestedUpsells,
  });
  const [selectedUpsellIds, setSelectedUpsellIds] = useState<string[]>(
    suggestedUpsells.filter((item) => item.recommended).slice(0, 1).map((item) => item.id),
  );

  useEffect(() => {
    setUpsellState({
      heading: upsellHeading,
      rationale: upsellRationale,
      options: suggestedUpsells,
    });
    setSelectedUpsellIds(suggestedUpsells.filter((item) => item.recommended).slice(0, 1).map((item) => item.id));
  }, [suggestedUpsells, upsellHeading, upsellRationale]);

  useEffect(() => {
    let dead = false;
    const handle = window.setTimeout(async () => {
      const contact = phone.trim() || email.trim();
      if (contact.length < 3) return;
      const params = new URLSearchParams({
        serviceId,
        ...(phone.trim() ? { phone: phone.trim() } : {}),
        ...(email.trim() ? { email: email.trim() } : {}),
      });
      const res = await fetch(`/api/revenue/upsells?${params.toString()}`);
      const json = (await res.json()) as
        | { ok: true; upsells: UpsellOption[]; heading: string; rationale: string }
        | { ok: false };
      if (dead || !json.ok) return;
      setUpsellState({
        heading: json.heading,
        rationale: json.rationale,
        options: json.upsells,
      });
      setSelectedUpsellIds(json.upsells.filter((item) => item.recommended).slice(0, 1).map((item) => item.id));
    }, 350);

    return () => {
      dead = true;
      window.clearTimeout(handle);
    };
  }, [email, phone, serviceId]);

  const selectedUpsells = useMemo(
    () => upsellState.options.filter((item) => selectedUpsellIds.includes(item.id)),
    [selectedUpsellIds, upsellState.options],
  );
  const projectedTotalCents =
    service.priceCents + selectedUpsells.reduce((sum, item) => sum + item.priceCents, 0);

  return (
    <section className="mt-6 rounded-2xl border border-crisp-white/10 bg-crisp-white/5 p-6 font-sans">
      <div className="text-sm text-crisp-white/80">Finalize Booking</div>
      <p className="mt-2 text-sm leading-6 text-crisp-white/70">
        This writes to Postgres and creates both the client and appointment record.
      </p>

      <div className="mt-4 rounded-2xl border border-crisp-white/10 bg-obsidian/70 p-4">
        <div className="flex items-center justify-between gap-3">
          <div>
            <div className="text-xs uppercase tracking-[0.2em] text-master-gold">
              Ticket Builder
            </div>
            <div className="mt-1 text-sm text-crisp-white/80">{upsellState.heading}</div>
            <div className="mt-1 text-xs text-crisp-white/55">{upsellState.rationale}</div>
          </div>
          <div className="text-right">
            <div className="text-xs text-crisp-white/60">Projected ticket</div>
            <div className="text-base font-semibold text-crisp-white">
              {formatMoney(projectedTotalCents)}
            </div>
          </div>
        </div>
        <div className="mt-4 grid grid-cols-1 gap-3">
          {upsellState.options.map((option) => {
            const checked = selectedUpsellIds.includes(option.id);
            return (
              <label
                key={option.id}
                className={`flex cursor-pointer items-start justify-between gap-4 rounded-xl border px-4 py-3 transition ${
                  checked
                    ? "border-master-gold/40 bg-master-gold/10"
                    : "border-crisp-white/10 bg-crisp-white/5"
                }`}
              >
                <span className="flex items-start gap-3">
                  <input
                    type="checkbox"
                    className="mt-1 accent-master-gold"
                    checked={checked}
                    onChange={(e) => {
                      setSelectedUpsellIds((prev) =>
                        e.target.checked
                          ? Array.from(new Set([...prev, option.id]))
                          : prev.filter((id) => id !== option.id),
                      );
                    }}
                  />
                  <span>
                    <span className="flex items-center gap-2">
                      <span className="font-semibold text-crisp-white">{option.label}</span>
                      {option.recommended ? (
                        <span className="rounded-full border border-master-gold/40 bg-master-gold/10 px-2 py-0.5 text-[10px] uppercase tracking-[0.18em] text-master-gold">
                          Most Popular
                        </span>
                      ) : null}
                    </span>
                    <span className="mt-1 block text-xs leading-5 text-crisp-white/65">
                      {option.description}
                    </span>
                  </span>
                </span>
                <span className="text-sm text-crisp-white">{formatMoney(option.priceCents)}</span>
              </label>
            );
          })}
        </div>
      </div>

      <form
        className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2"
        onSubmit={async (e) => {
          e.preventDefault();
          setPending(true);
          setErr(null);
          setOk(null);

          try {
            const res = await fetch("/api/appointments", {
              method: "POST",
              headers: { "content-type": "application/json" },
              body: JSON.stringify({
                serviceId,
                barberSlug,
                startIso,
                client: { name, phone, email },
                styleProfile: {
                  beveragePreference: beverage || undefined,
                  hairTexture: hairTexture || undefined,
                  chairPreference:
                    chairPreference === "quiet" || chairPreference === "social"
                      ? chairPreference
                      : undefined,
                },
                upsells: selectedUpsells,
              }),
            });
            const json = (await res.json()) as
              | { ok: true; appointmentId: string }
              | { ok: false; error: string };
            if (!res.ok || !json.ok) {
              setErr(json.ok ? "Failed to create appointment" : json.error);
              return;
            }
            setOk(json.appointmentId);
          } catch {
            setErr("Failed to create appointment");
          } finally {
            setPending(false);
          }
        }}
      >
        <input
          className="h-11 rounded-xl border border-crisp-white/10 bg-obsidian px-3 text-sm text-crisp-white"
          name="name"
          placeholder="Client name"
          required
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
        <input
          className="h-11 rounded-xl border border-crisp-white/10 bg-obsidian px-3 text-sm text-crisp-white"
          name="phone"
          placeholder="Phone"
          required
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
        />
        <input
          className="h-11 rounded-xl border border-crisp-white/10 bg-obsidian px-3 text-sm text-crisp-white"
          name="email"
          placeholder="Email (optional)"
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
        <select
          className="h-11 rounded-xl border border-crisp-white/10 bg-obsidian px-3 text-sm text-crisp-white"
          name="chairPreference"
          value={chairPreference}
          onChange={(e) => setChairPreference(e.target.value)}
        >
          <option value="">Chair preference</option>
          <option value="quiet">Quiet</option>
          <option value="social">Social</option>
        </select>
        <input
          className="h-11 rounded-xl border border-crisp-white/10 bg-obsidian px-3 text-sm text-crisp-white"
          name="beveragePreference"
          placeholder="Beverage preference"
          value={beverage}
          onChange={(e) => setBeverage(e.target.value)}
        />
        <input
          className="h-11 rounded-xl border border-crisp-white/10 bg-obsidian px-3 text-sm text-crisp-white"
          name="hairTexture"
          placeholder="Hair texture"
          value={hairTexture}
          onChange={(e) => setHairTexture(e.target.value)}
        />

        <button
          type="submit"
          disabled={pending}
          className="h-11 rounded-xl bg-master-gold px-5 text-sm font-semibold text-obsidian disabled:opacity-50 sm:col-span-2"
        >
          {pending ? "Creating..." : "Confirm Booking"}
        </button>
      </form>

      {ok ? (
        <p className="mt-3 text-sm text-master-gold">Booked. Appointment ID: {ok}</p>
      ) : null}
      {err ? <p className="mt-3 text-sm text-red-300">Error: {err}</p> : null}
    </section>
  );
}

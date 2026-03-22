"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { DateTime } from "luxon";

import { SHOP_TIME_ZONE } from "@/lib/booking/config";
import type { Service } from "@/lib/services";

type AvailabilityResponse =
  | { ok: false; error: string }
  | {
      ok: true;
      barberId: string;
      serviceId: string;
      date: string;
      tz: string;
      bufferMin: number;
      leadTimeMin: number;
      window: { startIso: string; endIso: string };
      slots: Array<{ startIso: string; score: number }>;
    };

type BarbersResponse =
  | { ok: false }
  | { ok: true; barbers: Array<{ id: string; name: string; specialty: string | null }> };

function fmtSlot(iso: string) {
  const dt = DateTime.fromISO(iso, { zone: SHOP_TIME_ZONE });
  return dt.toFormat("h:mm a");
}

function nextDays(count: number) {
  const out: string[] = [];
  const now = DateTime.now().setZone(SHOP_TIME_ZONE).startOf("day");
  for (let i = 0; i < count; i++) out.push(now.plus({ days: i }).toISODate()!);
  return out;
}

export function TimeSelection({ service }: { service: Service }) {
  const router = useRouter();
  const [barbers, setBarbers] = useState<Array<{ id: string; name: string }>>([]);
  const [barberId, setBarberId] = useState("");
  const [date, setDate] = useState(() => DateTime.now().setZone(SHOP_TIME_ZONE).toISODate()!);
  const [loading, setLoading] = useState(false);
  const [data, setData] = useState<AvailabilityResponse | null>(null);

  const dateOptions = useMemo(() => nextDays(10), []);

  useEffect(() => {
    let cancelled = false;
    async function run() {
      const res = await fetch("/api/barbers");
      const json = (await res.json()) as BarbersResponse;
      if (cancelled || !json.ok) return;
      const mapped = json.barbers.map((b) => ({ id: b.id, name: b.name }));
      setBarbers(mapped);
      setBarberId((prev) => (prev || mapped[0]?.id || ""));
    }
    run();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!barberId) return;
    let cancelled = false;
    async function run() {
      setLoading(true);
      try {
        const res = await fetch(
          `/api/availability?barberId=${encodeURIComponent(barberId)}&serviceId=${encodeURIComponent(
            service.id,
          )}&date=${encodeURIComponent(date)}`,
        );
        const json = (await res.json()) as AvailabilityResponse;
        if (!cancelled) setData(json);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    run();
    return () => {
      cancelled = true;
    };
  }, [barberId, date, service.id]);

  return (
    <section className="w-full">
      <div className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 className="text-2xl text-crisp-white sm:text-3xl">Select Time</h2>
          <p className="mt-2 max-w-2xl font-sans text-sm leading-6 text-crisp-white/70">
            Availability is optimized by J-Curve logic to stack the day and eliminate dead
            gaps. The 1-hour rule and buffer times are enforced server-side.
          </p>
        </div>
        <div className="rounded-2xl border border-crisp-white/10 bg-crisp-white/5 px-5 py-4 font-sans">
          <div className="text-xs text-crisp-white/60">Selected service</div>
          <div className="mt-1 text-sm font-semibold text-crisp-white">{service.name}</div>
          <div className="mt-1 text-xs text-crisp-white/70">
            Duration: {service.durationMinutes} min
          </div>
        </div>
      </div>

      <div className="mt-7 grid grid-cols-1 gap-4 sm:grid-cols-3">
        <label className="rounded-2xl border border-crisp-white/10 bg-crisp-white/5 p-4 font-sans">
          <div className="text-xs text-crisp-white/60">Barber</div>
          <select
            className="mt-2 h-11 w-full rounded-xl border border-crisp-white/10 bg-obsidian px-3 text-sm text-crisp-white"
            value={barberId}
            onChange={(e) => setBarberId(e.target.value)}
            disabled={barbers.length === 0}
          >
            {barbers.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name}
              </option>
            ))}
          </select>
        </label>

        <label className="rounded-2xl border border-crisp-white/10 bg-crisp-white/5 p-4 font-sans">
          <div className="text-xs text-crisp-white/60">Date</div>
          <select
            className="mt-2 h-11 w-full rounded-xl border border-crisp-white/10 bg-obsidian px-3 text-sm text-crisp-white"
            value={date}
            onChange={(e) => setDate(e.target.value)}
          >
            {dateOptions.map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </select>
        </label>

        <div className="rounded-2xl border border-crisp-white/10 bg-crisp-white/5 p-4 font-sans">
          <div className="text-xs text-crisp-white/60">Rules</div>
          <div className="mt-2 text-sm text-crisp-white/80">Lead time: 60 min</div>
          <div className="mt-1 text-sm text-crisp-white/80">Buffer: 15 min</div>
        </div>
      </div>

      <div className="mt-7">
        <div className="mb-3 flex items-center justify-between">
          <div className="font-sans text-sm text-crisp-white/80">
            Recommended times (best first)
          </div>
          {loading ? (
            <div className="font-sans text-xs text-crisp-white/60">Loading...</div>
          ) : null}
        </div>

        {data && "ok" in data && data.ok === false ? (
          <div className="rounded-2xl border border-crisp-white/10 bg-crisp-white/5 p-6 font-sans text-sm text-crisp-white/80">
            No availability for this barber/date.
          </div>
        ) : null}

        {data && "ok" in data && data.ok === true ? (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {data.slots.map((s) => (
              <button
                key={s.startIso}
                className="h-11 rounded-xl border border-crisp-white/10 bg-obsidian font-sans text-sm text-crisp-white hover:border-master-gold/40 hover:bg-crisp-white/5"
                onClick={() => {
                  router.push(
                    `/book/policy?serviceId=${encodeURIComponent(
                      service.id,
                    )}&barberId=${encodeURIComponent(barberId)}&start=${encodeURIComponent(
                      s.startIso,
                    )}`,
                  );
                }}
              >
                {fmtSlot(s.startIso)}
              </button>
            ))}
          </div>
        ) : null}
      </div>
    </section>
  );
}

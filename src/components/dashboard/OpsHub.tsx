"use client";

import { useEffect, useState } from "react";

type Pulse = {
  date: string;
  revenueCents: number;
  forfeitedCents: number;
  productSalesCents: number;
  booked: number;
  noShows: number;
  completed: number;
};

type LiveSeat = { openSeats: number; activeBarbers: number; occupiedSeats: number };
type FireRow = { barber: string; fire: boolean; bookedPct: number };
type ProctorRow = {
  barber: string;
  slug: string;
  isProctor: boolean;
  scheduledMin: number;
  actualMin: number;
  efficiency: number;
  appointments: number;
  clients: number;
  revenueCents: number;
  avgTicketCents: number;
  rebookRate: number;
  noShowRate: number;
};

function money(cents: number) {
  return new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(
    cents / 100,
  );
}

export function OpsHub({
  initialPulse,
  initialLive,
  initialFireRows,
}: {
  initialPulse: Pulse | null;
  initialLive: LiveSeat | null;
  initialFireRows: FireRow[];
}) {
  const [pulse, setPulse] = useState<Pulse | null>(initialPulse);
  const [live, setLive] = useState<LiveSeat | null>(initialLive);
  const [note, setNote] = useState("");
  const [fireRows, setFireRows] = useState<FireRow[]>(initialFireRows);
  const [proctorRows, setProctorRows] = useState<ProctorRow[]>([]);

  async function refresh() {
    const [p, l, f] = await Promise.all([
      fetch("/api/dashboard/daily-pulse").then((r) => r.json()),
      fetch("/api/live-seat").then((r) => r.json()),
      fetch("/api/dashboard/fire-streak").then((r) => r.json()),
    ]);
    if (p.ok) setPulse(p);
    if (l.ok) setLive(l);
    if (f.ok) setFireRows(f.rows);
    const proctor = await fetch("/api/dashboard/proctor").then((r) => r.json());
    if (proctor.ok) setProctorRows(proctor.performance);
  }

  useEffect(() => {
    const initial = window.setTimeout(() => {
      void refresh();
    }, 0);
    const id = setInterval(() => void refresh(), 15000);
    return () => {
      window.clearTimeout(initial);
      clearInterval(id);
    };
  }, []);

  return (
    <section className="mt-8 rounded-2xl border border-crisp-white/10 bg-crisp-white/5 p-6 font-sans">
      <h2 className="text-2xl text-crisp-white">Autonomous Ops Hub</h2>
      <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="rounded-xl border border-crisp-white/10 bg-obsidian/70 p-4">
          <div className="text-xs text-crisp-white/60">Daily Revenue</div>
          <div className="mt-1 text-lg text-crisp-white">
            {pulse ? money(pulse.revenueCents) : "--"}
          </div>
        </div>
        <div className="rounded-xl border border-crisp-white/10 bg-obsidian/70 p-4">
          <div className="text-xs text-crisp-white/60">Forfeited Funds</div>
          <div className="mt-1 text-lg text-crisp-white">
            {pulse ? money(pulse.forfeitedCents) : "--"}
          </div>
        </div>
        <div className="rounded-xl border border-crisp-white/10 bg-obsidian/70 p-4">
          <div className="text-xs text-crisp-white/60">Live Seats</div>
          <div className="mt-1 text-lg text-master-gold">
            {live ? `${live.openSeats} open` : "--"}
          </div>
        </div>
        <div className="rounded-xl border border-crisp-white/10 bg-obsidian/70 p-4 sm:col-span-3">
          <div className="text-xs text-crisp-white/60">Barber Revenue Snapshot</div>
          <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {proctorRows.length === 0 ? (
              <span className="text-sm text-crisp-white/60">No barber revenue data yet.</span>
            ) : (
              proctorRows.map((row) => (
                <div key={row.slug} className="rounded-xl border border-crisp-white/10 bg-crisp-white/5 p-4">
                  <div className="flex items-center justify-between gap-2">
                    <div className="text-sm font-semibold text-crisp-white">{row.barber}</div>
                    {row.isProctor ? (
                      <span className="rounded-full border border-master-gold/30 bg-master-gold/10 px-2 py-0.5 text-[10px] uppercase tracking-[0.18em] text-master-gold">
                        Proctor
                      </span>
                    ) : null}
                  </div>
                  <div className="mt-3 grid grid-cols-2 gap-2 text-xs text-crisp-white/65">
                    <div>Clients: {row.clients}</div>
                    <div>Appts: {row.appointments}</div>
                    <div>Revenue: {money(row.revenueCents)}</div>
                    <div>Avg ticket: {money(row.avgTicketCents)}</div>
                    <div>Rebook: {row.rebookRate}%</div>
                    <div>No-show: {row.noShowRate}%</div>
                  </div>
                  <div className="mt-3 h-2 rounded-full bg-crisp-white/10">
                    <div
                      className="h-2 rounded-full bg-master-gold"
                      style={{ width: `${Math.min(100, row.efficiency)}%` }}
                    />
                  </div>
                  <div className="mt-2 text-xs text-crisp-white/55">
                    Efficiency {row.efficiency}% • Scheduled {row.scheduledMin}m • Actual {row.actualMin}m
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
        <div className="rounded-xl border border-crisp-white/10 bg-obsidian/70 p-4 sm:col-span-3">
          <div className="text-xs text-crisp-white/60">Fire Streak</div>
          <div className="mt-2 flex flex-wrap gap-2">
            {fireRows.length === 0 ? (
              <span className="text-sm text-crisp-white/60">No data yet</span>
            ) : (
              fireRows.map((r) => (
                <span
                  key={r.barber}
                  className={`rounded-full px-3 py-1 text-xs ${
                    r.fire
                      ? "border border-amber-300/40 bg-amber-300/20 text-amber-200"
                      : "border border-crisp-white/15 bg-crisp-white/5 text-crisp-white/70"
                  }`}
                >
                  {r.barber} {r.fire ? "Fire" : ""} ({r.bookedPct}%)
                </span>
              ))
            )}
          </div>
        </div>
      </div>

      <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-2">
        <button
          className="h-11 rounded-xl bg-master-gold px-5 text-sm font-semibold text-obsidian"
          onClick={async () => {
            await fetch("/api/ops/late-enforcement", { method: "POST" });
            setNote("Late-enforcement sweep queued.");
          }}
        >
          Run 5-Minute Enforcement Sweep
        </button>
        <div className="rounded-xl border border-master-gold/30 bg-master-gold/10 px-5 py-3">
          <div className="text-xs uppercase tracking-[0.18em] text-master-gold">
            Revenue Engine Active
          </div>
          <div className="mt-1 text-sm text-crisp-white/80">Auto-running in the background.</div>
        </div>
        <form
          className="flex gap-2"
          onSubmit={async (e) => {
            e.preventDefault();
            const fd = new FormData(e.currentTarget);
            const message = String(fd.get("message") || "").trim();
            if (!message) return;
            await fetch("/api/dashboard/mass-text", {
              method: "POST",
              headers: { "content-type": "application/json" },
              body: JSON.stringify({ message }),
            });
            setNote("Mass text queued for today.");
            (e.target as HTMLFormElement).reset();
          }}
        >
          <input
            name="message"
            placeholder="Message all clients booked today..."
            className="h-11 flex-1 rounded-xl border border-crisp-white/10 bg-obsidian px-3 text-sm text-crisp-white"
          />
          <button className="h-11 rounded-xl border border-master-gold/40 px-4 text-sm text-master-gold">
            Send
          </button>
        </form>
      </div>
      {note ? <p className="mt-3 text-sm text-master-gold">{note}</p> : null}
    </section>
  );
}

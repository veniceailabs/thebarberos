"use client";

import { useState } from "react";

type Station = {
  id: string;
  code: string;
  name: string;
  health: "HEALTHY" | "WARNING" | "MAINTENANCE" | "OUT_OF_SERVICE";
  notes: string | null;
  nextServiceDueAt: string | null;
};

export function StationsAdmin({ initialStations }: { initialStations: Station[] }) {
  const [stations, setStations] = useState<Station[]>(initialStations);
  const [msg, setMsg] = useState("");

  async function load() {
    const res = await fetch("/api/admin/stations");
    const json = (await res.json()) as { ok: boolean; stations: Station[] };
    if (json.ok) setStations(json.stations);
  }

  return (
    <div className="space-y-6">
      <section className="rounded-2xl border border-crisp-white/10 bg-crisp-white/5 p-6 font-sans">
        <h2 className="text-lg font-semibold text-crisp-white">Add Station</h2>
        <form
          className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2"
          onSubmit={async (e) => {
            e.preventDefault();
            setMsg("");
            const fd = new FormData(e.currentTarget);
            const body = {
              code: String(fd.get("code") || ""),
              name: String(fd.get("name") || ""),
              health: String(fd.get("health") || "HEALTHY"),
              notes: String(fd.get("notes") || "") || undefined,
            };
            const res = await fetch("/api/admin/stations", {
              method: "POST",
              headers: { "content-type": "application/json" },
              body: JSON.stringify(body),
            });
            const json = (await res.json()) as { ok: boolean; error?: string };
            if (!json.ok) setMsg(`Error: ${json.error ?? "failed"}`);
            else {
              setMsg("Station created.");
              (e.target as HTMLFormElement).reset();
              await load();
            }
          }}
        >
          <input
            name="code"
            placeholder="S1"
            required
            className="h-11 rounded-xl border border-crisp-white/10 bg-obsidian px-3 text-sm"
          />
          <input
            name="name"
            placeholder="Chair 1"
            required
            className="h-11 rounded-xl border border-crisp-white/10 bg-obsidian px-3 text-sm"
          />
          <select
            name="health"
            className="h-11 rounded-xl border border-crisp-white/10 bg-obsidian px-3 text-sm"
          >
            <option value="HEALTHY">Healthy</option>
            <option value="WARNING">Warning</option>
            <option value="MAINTENANCE">Maintenance</option>
            <option value="OUT_OF_SERVICE">Out of Service</option>
          </select>
          <input
            name="notes"
            placeholder="Maintenance notes"
            className="h-11 rounded-xl border border-crisp-white/10 bg-obsidian px-3 text-sm"
          />
          <button className="h-11 rounded-xl bg-master-gold px-5 text-sm font-semibold text-obsidian sm:col-span-2">
            Save Station
          </button>
        </form>
        {msg ? <p className="mt-3 text-sm text-master-gold">{msg}</p> : null}
      </section>

      <section className="rounded-2xl border border-crisp-white/10 bg-crisp-white/5 p-6 font-sans">
        <h2 className="text-lg font-semibold text-crisp-white">Station Health</h2>
        <div className="mt-4 space-y-2">
          {stations.map((s) => (
            <div
              key={s.id}
              className="rounded-xl border border-crisp-white/10 bg-obsidian/70 px-4 py-3 text-sm"
            >
              <span className="font-semibold">{s.code}</span> {s.name}
              <span className="ml-2 text-master-gold">{s.health}</span>
              {s.notes ? <div className="text-crisp-white/70">{s.notes}</div> : null}
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

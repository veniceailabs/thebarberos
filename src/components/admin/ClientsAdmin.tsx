"use client";

import { useState } from "react";

type Client = {
  id: string;
  name: string | null;
  phone: string | null;
  email: string | null;
  isVIP: boolean;
  lateCount: number;
};

export function ClientsAdmin({ initialClients }: { initialClients: Client[] }) {
  const [clients, setClients] = useState<Client[]>(initialClients);
  const [message, setMessage] = useState("");

  async function load() {
    const res = await fetch("/api/admin/clients");
    const json = (await res.json()) as { ok: boolean; clients: Client[] };
    if (json.ok) setClients(json.clients);
  }

  return (
    <div className="space-y-6">
      <section className="rounded-2xl border border-crisp-white/10 bg-crisp-white/5 p-6 font-sans">
        <h2 className="text-lg font-semibold text-crisp-white">Add Client</h2>
        <form
          className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2"
          onSubmit={async (e) => {
            e.preventDefault();
            setMessage("");
            const fd = new FormData(e.currentTarget);
            const body = {
              name: String(fd.get("name") || ""),
              phone: String(fd.get("phone") || ""),
              email: String(fd.get("email") || "") || undefined,
              isVIP: String(fd.get("isVIP") || "") === "on",
              lateCount: Number(fd.get("lateCount") || 0),
              notes: String(fd.get("notes") || "") || undefined,
              preferences: {
                beveragePreference: String(fd.get("beveragePreference") || "") || "",
                chairPreference: String(fd.get("chairPreference") || "") || "",
              },
            };
            const res = await fetch("/api/admin/clients", {
              method: "POST",
              headers: { "content-type": "application/json" },
              body: JSON.stringify(body),
            });
            const json = (await res.json()) as { ok: boolean; error?: string };
            if (!json.ok) {
              setMessage(`Error: ${json.error ?? "failed"}`);
              return;
            }
            setMessage("Client created.");
            (e.target as HTMLFormElement).reset();
            await load();
          }}
        >
          <input
            name="name"
            required
            placeholder="Client name"
            className="h-11 rounded-xl border border-crisp-white/10 bg-obsidian px-3 text-sm"
          />
          <input
            name="phone"
            required
            placeholder="Phone"
            className="h-11 rounded-xl border border-crisp-white/10 bg-obsidian px-3 text-sm"
          />
          <input
            name="email"
            placeholder="Email"
            type="email"
            className="h-11 rounded-xl border border-crisp-white/10 bg-obsidian px-3 text-sm"
          />
          <input
            name="lateCount"
            type="number"
            defaultValue={0}
            placeholder="Late count"
            className="h-11 rounded-xl border border-crisp-white/10 bg-obsidian px-3 text-sm"
          />
          <input
            name="beveragePreference"
            placeholder="Beverage preference"
            className="h-11 rounded-xl border border-crisp-white/10 bg-obsidian px-3 text-sm"
          />
          <select
            name="chairPreference"
            className="h-11 rounded-xl border border-crisp-white/10 bg-obsidian px-3 text-sm"
          >
            <option value="">Chair preference</option>
            <option value="quiet">Quiet</option>
            <option value="social">Social</option>
          </select>
          <input
            name="notes"
            placeholder="Notes"
            className="h-11 rounded-xl border border-crisp-white/10 bg-obsidian px-3 text-sm sm:col-span-2"
          />
          <label className="flex items-center gap-2 text-sm text-crisp-white/80 sm:col-span-2">
            <input type="checkbox" name="isVIP" className="accent-master-gold" />
            VIP client
          </label>
          <button
            type="submit"
            className="h-11 rounded-xl bg-master-gold px-5 text-sm font-semibold text-obsidian sm:col-span-2"
          >
            Create Client
          </button>
        </form>
        {message ? <p className="mt-3 text-sm text-master-gold">{message}</p> : null}
      </section>

      <section className="rounded-2xl border border-crisp-white/10 bg-crisp-white/5 p-6 font-sans">
        <h2 className="text-lg font-semibold text-crisp-white">Recent Clients</h2>
        <div className="mt-4 space-y-2">
          {clients.map((c) => (
            <div
              key={c.id}
              className="rounded-xl border border-crisp-white/10 bg-obsidian/70 px-4 py-3 text-sm"
            >
              <span className="font-semibold text-crisp-white">{c.name ?? "Unnamed"}</span>
              {c.isVIP ? <span className="ml-2 text-master-gold">VIP</span> : null}
              <span className="ml-2 text-crisp-white/70">Late count: {c.lateCount}</span>
              <div className="text-crisp-white/60">{c.phone ?? "no phone"}</div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

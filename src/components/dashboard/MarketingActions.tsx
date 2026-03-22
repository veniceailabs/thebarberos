"use client";

import { useState } from "react";

export function MarketingActions({ todayIso }: { todayIso: string }) {
  const [message, setMessage] = useState("Fill 5 slots this afternoon");
  const [note, setNote] = useState("");

  async function run(path: string, body: unknown) {
    setNote("");
    const res = await fetch(path, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    });
    const json = (await res.json()) as { ok: boolean; error?: string };
    setNote(json.ok ? "Queued." : `Error: ${json.error ?? "failed"}`);
  }

  return (
    <div className="grid grid-cols-1 gap-3 lg:grid-cols-3">
      <button
        type="button"
        onClick={() => run("/api/ops/harvest/run", { dateIso: todayIso })}
        className="rounded-2xl border border-crisp-white/10 bg-obsidian/70 p-4 text-left"
      >
        <div className="text-sm text-crisp-white">Run growth loops</div>
        <div className="mt-1 text-sm text-crisp-white/60">Reviews, rebook, and product re-up.</div>
      </button>
      <button
        type="button"
        onClick={() => run("/api/ops/late-enforcement", {})}
        className="rounded-2xl border border-crisp-white/10 bg-obsidian/70 p-4 text-left"
      >
        <div className="text-sm text-crisp-white">Late recovery sweep</div>
        <div className="mt-1 text-sm text-crisp-white/60">Re-activate missed chair revenue.</div>
      </button>
      <form
        className="rounded-2xl border border-crisp-white/10 bg-obsidian/70 p-4"
        onSubmit={(e) => {
          e.preventDefault();
          void run("/api/dashboard/mass-text", { message });
        }}
      >
        <div className="text-sm text-crisp-white">Mass text today</div>
        <input
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          className="mt-3 h-11 w-full rounded-xl border border-crisp-white/10 bg-obsidian px-3 text-sm text-crisp-white"
          placeholder="Fill 5 slots this afternoon"
        />
        <button className="mt-4 rounded-full bg-master-gold px-4 py-2 text-sm font-semibold text-obsidian">
          Send Campaign
        </button>
      </form>
      {note ? <div className="lg:col-span-3 text-sm text-master-gold">{note}</div> : null}
    </div>
  );
}

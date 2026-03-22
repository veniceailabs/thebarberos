"use client";

import { useState } from "react";

type Props = {
  appointmentId: string;
};

async function patchStatus(appointmentId: string, status: string) {
  const res = await fetch(`/api/appointments/${appointmentId}/status`, {
    method: "PATCH",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ status }),
  });
  return (await res.json()) as { ok: boolean; error?: string };
}

async function postArrival(appointmentId: string, action: "IM_HERE" | "CHAIR_READY") {
  const res = await fetch(`/api/appointments/${appointmentId}/arrival`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ action }),
  });
  return (await res.json()) as { ok: boolean; error?: string };
}

export function BookingActions({ appointmentId }: Props) {
  const [note, setNote] = useState<string>("");

  async function run(label: string, task: () => Promise<{ ok: boolean; error?: string }>) {
    setNote("");
    const json = await task();
    if (!json.ok) {
      setNote(`Error: ${json.error ?? "failed"}`);
      return;
    }
    setNote(`${label} queued.`);
  }

  return (
    <div className="flex flex-wrap gap-2 text-xs">
      <button
        type="button"
        onClick={() => run("Checked in", () => postArrival(appointmentId, "IM_HERE"))}
        className="rounded-full border border-crisp-white/10 bg-crisp-white/5 px-3 py-1 text-crisp-white hover:border-master-gold/30 hover:text-master-gold"
      >
        Check In
      </button>
      <button
        type="button"
        onClick={() => run("Chair ready", () => postArrival(appointmentId, "CHAIR_READY"))}
        className="rounded-full border border-crisp-white/10 bg-crisp-white/5 px-3 py-1 text-crisp-white hover:border-master-gold/30 hover:text-master-gold"
      >
        Chair Ready
      </button>
      <button
        type="button"
        onClick={() => run("No-show marked", () => patchStatus(appointmentId, "NO_SHOW"))}
        className="rounded-full border border-crisp-white/10 bg-crisp-white/5 px-3 py-1 text-crisp-white hover:border-master-gold/30 hover:text-master-gold"
      >
        Mark No-Show
      </button>
      <button
        type="button"
        onClick={() => run("Recovery triggered", () => patchStatus(appointmentId, "CANCELLED"))}
        className="rounded-full border border-master-gold/30 bg-master-gold/10 px-3 py-1 text-master-gold hover:bg-master-gold/15"
      >
        Force Rebook
      </button>
      {note ? <div className="basis-full text-[11px] text-master-gold">{note}</div> : null}
    </div>
  );
}

"use client";

import { useState } from "react";

type Props = {
  barberId?: string | null;
  serviceId?: string | null;
  windowStartIso: string;
  windowEndIso: string;
  label?: string;
};

export function GapBroadcastButton({
  barberId,
  serviceId,
  windowStartIso,
  windowEndIso,
  label = "Fill Gap",
}: Props) {
  const [note, setNote] = useState("");

  return (
    <div className="flex flex-col items-start gap-2">
      <button
        type="button"
        onClick={async () => {
          setNote("");
          const res = await fetch("/api/dashboard/waitlist/broadcast", {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({
              barberId: barberId ?? undefined,
              serviceId: serviceId ?? undefined,
              windowStartIso,
              windowEndIso,
              reason: "cancellation",
            }),
          });
          const json = (await res.json()) as { ok: boolean; error?: string };
          setNote(json.ok ? "Waitlist broadcast queued." : `Error: ${json.error ?? "failed"}`);
        }}
        className="rounded-full border border-master-gold/30 bg-master-gold/10 px-3 py-1 text-xs text-master-gold hover:bg-master-gold/15"
      >
        {label}
      </button>
      {note ? <span className="text-[11px] text-crisp-white/55">{note}</span> : null}
    </div>
  );
}

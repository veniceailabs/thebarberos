"use client";

import { useEffect, useState } from "react";

export function LiveSeatBadge() {
  const [openSeats, setOpenSeats] = useState<number | null>(null);

  useEffect(() => {
    let dead = false;
    async function tick() {
      const res = await fetch("/api/live-seat", { cache: "no-store" });
      const json = (await res.json()) as { ok: boolean; openSeats?: number };
      if (!dead && json.ok && typeof json.openSeats === "number") setOpenSeats(json.openSeats);
    }
    void tick();
    const id = setInterval(() => void tick(), 15000);
    return () => {
      dead = true;
      clearInterval(id);
    };
  }, []);

  const liveNow = openSeats !== null && openSeats > 0;
  return (
    <div className="inline-flex items-center gap-2 rounded-full border border-crisp-white/10 bg-crisp-white/5 px-4 py-2 font-sans text-xs text-crisp-white/80">
      <span
        className={`h-2 w-2 rounded-full ${liveNow ? "bg-emerald-400" : "bg-amber-400"}`}
      />
      Live Seat: {openSeats === null ? "Checking..." : `${openSeats} open now`}
    </div>
  );
}


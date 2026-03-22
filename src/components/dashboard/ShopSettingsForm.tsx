"use client";

import { useState } from "react";

type Props = {
  shop: {
    name: string;
    theme: {
      primary: string;
      secondary: string;
      logoUrl: string | null;
    };
    policy: {
      lateGraceMinutes: number;
      leadTimeMinutes: number;
      bufferMinutes: number;
      jCurveEnabled: boolean;
    };
  };
};

export function ShopSettingsForm({ shop }: Props) {
  const [note, setNote] = useState("");

  return (
    <form
      className="grid grid-cols-1 gap-3 rounded-2xl border border-crisp-white/10 bg-crisp-white/5 p-5 sm:grid-cols-2"
      onSubmit={async (e) => {
        e.preventDefault();
        setNote("");
        const fd = new FormData(e.currentTarget);
        const body = {
          name: String(fd.get("name") || "").trim(),
          primaryColor: String(fd.get("primaryColor") || "").trim(),
          secondaryColor: String(fd.get("secondaryColor") || "").trim(),
          logoUrl: String(fd.get("logoUrl") || "").trim(),
          lateGraceMinutes: Number(fd.get("lateGraceMinutes") || 0),
          leadTimeMinutes: Number(fd.get("leadTimeMinutes") || 0),
          bufferMinutes: Number(fd.get("bufferMinutes") || 0),
          jCurveEnabled: String(fd.get("jCurveEnabled") || "") === "on",
        };
        const res = await fetch("/api/dashboard/settings", {
          method: "PATCH",
          headers: { "content-type": "application/json" },
          body: JSON.stringify(body),
        });
        const json = (await res.json()) as { ok: boolean; error?: string };
        setNote(json.ok ? "Shop settings updated." : `Error: ${json.error ?? "failed"}`);
      }}
    >
      <input
        name="name"
        defaultValue={shop.name}
        className="h-11 rounded-xl border border-crisp-white/10 bg-obsidian px-3 text-sm text-crisp-white"
        placeholder="Shop name"
      />
      <input
        name="logoUrl"
        defaultValue={shop.theme.logoUrl ?? ""}
        className="h-11 rounded-xl border border-crisp-white/10 bg-obsidian px-3 text-sm text-crisp-white"
        placeholder="Logo URL"
      />
      <input
        name="primaryColor"
        defaultValue={shop.theme.primary}
        className="h-11 rounded-xl border border-crisp-white/10 bg-obsidian px-3 text-sm text-crisp-white"
        placeholder="#D4AF37"
      />
      <input
        name="secondaryColor"
        defaultValue={shop.theme.secondary}
        className="h-11 rounded-xl border border-crisp-white/10 bg-obsidian px-3 text-sm text-crisp-white"
        placeholder="#0A0A0A"
      />
      <label className="flex items-center gap-2 text-sm text-crisp-white/80 sm:col-span-2">
        <input
          type="checkbox"
          name="jCurveEnabled"
          defaultChecked={shop.policy.jCurveEnabled}
          className="accent-master-gold"
        />
        J-curve booking enabled
      </label>
      <input
        name="leadTimeMinutes"
        type="number"
        defaultValue={shop.policy.leadTimeMinutes}
        className="h-11 rounded-xl border border-crisp-white/10 bg-obsidian px-3 text-sm text-crisp-white"
        placeholder="Lead time"
      />
      <input
        name="lateGraceMinutes"
        type="number"
        defaultValue={shop.policy.lateGraceMinutes}
        className="h-11 rounded-xl border border-crisp-white/10 bg-obsidian px-3 text-sm text-crisp-white"
        placeholder="Late grace"
      />
      <input
        name="bufferMinutes"
        type="number"
        defaultValue={shop.policy.bufferMinutes}
        className="h-11 rounded-xl border border-crisp-white/10 bg-obsidian px-3 text-sm text-crisp-white"
        placeholder="Buffer"
      />
      <button
        type="submit"
        className="h-11 rounded-xl bg-master-gold px-5 text-sm font-semibold text-obsidian sm:col-span-2"
      >
        Save Shop Settings
      </button>
      {note ? <p className="sm:col-span-2 text-sm text-master-gold">{note}</p> : null}
    </form>
  );
}

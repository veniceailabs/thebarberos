"use client";

import { useNexusAccess } from "@/components/NexusGate";

export function AppFooter() {
  const { unlocked } = useNexusAccess();

  return (
    <footer className="mt-16 border-t border-crisp-white/10 bg-obsidian/60">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-5 py-8 font-sans text-xs text-crisp-white/60 sm:px-8">
        <div>Property of Going Digital</div>
        <div className="flex items-center gap-3">
          {unlocked ? (
            <a
              href="/dashboard"
              className="rounded-full border border-master-gold/40 bg-master-gold/10 px-3 py-1 text-master-gold hover:bg-master-gold/15"
            >
              Admin
            </a>
          ) : null}
        </div>
      </div>
    </footer>
  );
}

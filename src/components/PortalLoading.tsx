"use client";

import { motion } from "framer-motion";

export function PortalLoading({ label = "Initializing Secure Preview" }: { label?: string }) {
  return (
    <div className="fixed inset-0 z-[9998] grid place-items-center bg-obsidian">
      <div className="flex flex-col items-center gap-6">
        <motion.div
          className="h-24 w-24 rounded-2xl border border-master-gold/30 bg-master-gold/10"
          style={{ transformStyle: "preserve-3d" }}
          initial={{ rotateX: 0, rotateY: 0, scale: 0.9, opacity: 0 }}
          animate={{
            rotateX: [0, 360, 720],
            rotateY: [0, 540, 1080],
            scale: [0.9, 1.0, 0.95],
            opacity: [0, 1, 1],
          }}
          transition={{
            duration: 1.6,
            ease: "easeInOut",
          }}
        />
        <div className="text-center">
          <div className="font-sans text-xs uppercase tracking-[0.3em] text-master-gold">
            Portal
          </div>
          <div className="mt-2 text-lg text-crisp-white">{label}</div>
          <div className="mt-1 font-sans text-xs text-crisp-white/60">
            Protected preview environment
          </div>
        </div>
      </div>
    </div>
  );
}

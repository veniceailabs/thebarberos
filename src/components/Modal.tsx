"use client";

import { useEffect } from "react";

type ModalProps = {
  title: string;
  open: boolean;
  onClose: () => void;
  children: React.ReactNode;
};

export function Modal({ title, open, onClose, children }: ModalProps) {
  useEffect(() => {
    if (!open) return;

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKeyDown);

    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      aria-hidden={!open}
    >
      <button
        className="absolute inset-0 bg-black/70 backdrop-blur-sm"
        aria-label="Close modal"
        onClick={onClose}
      />

      <section
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className="relative w-full max-w-xl rounded-2xl border border-crisp-white/10 bg-obsidian shadow-[0_20px_80px_rgba(0,0,0,0.6)]"
      >
        <header className="flex items-start justify-between gap-4 border-b border-crisp-white/10 px-6 py-5">
          <div>
            <h2 className="text-xl text-crisp-white">{title}</h2>
            <p className="mt-1 text-sm text-crisp-white/70 font-sans">
              Please review before proceeding.
            </p>
          </div>
          <button
            className="rounded-lg px-3 py-2 text-sm font-medium text-crisp-white/90 hover:bg-crisp-white/5"
            onClick={onClose}
          >
            Close
          </button>
        </header>

        <div className="px-6 py-5">{children}</div>
      </section>
    </div>
  );
}


"use client";

import { useMemo, useState } from "react";

import { Modal } from "@/components/Modal";
import type { Service } from "@/lib/services";

type StrictPolicyModalProps = {
  open: boolean;
  service: Service;
  onCancel: () => void;
  onAccept: () => void;
};

function formatMoney(cents: number) {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
  }).format(cents / 100);
}

export function StrictPolicyModal({
  open,
  service,
  onCancel,
  onAccept,
}: StrictPolicyModalProps) {
  const [accepted, setAccepted] = useState(false);

  const price = useMemo(() => formatMoney(service.priceCents), [service.priceCents]);
  const deposit = useMemo(
    () => formatMoney(service.depositCents),
    [service.depositCents],
  );

  return (
    <Modal title="Strict Policy Acknowledgment" open={open} onClose={onCancel}>
      <div className="space-y-5 font-sans">
        <div className="rounded-xl border border-master-gold/30 bg-master-gold/10 px-4 py-3">
          <div className="text-sm text-crisp-white/80">
            You’re booking:{" "}
            <span className="font-semibold text-crisp-white">{service.name}</span>
          </div>
          <div className="mt-1 text-sm text-crisp-white/80">
            Duration:{" "}
            <span className="font-semibold text-crisp-white">
              {service.durationMinutes} min
            </span>{" "}
            · Price:{" "}
            <span className="font-semibold text-crisp-white">{price}</span> · Deposit:{" "}
            <span className="font-semibold text-crisp-white">{deposit}</span>
          </div>
        </div>

        <ul className="space-y-2 text-sm leading-6 text-crisp-white/80">
          <li>
            <span className="text-master-gold">The 1-Hour Rule:</span> appointments
            cannot be booked less than 1 hour in advance.
          </li>
          <li>
            <span className="text-master-gold">The 5-Minute Clause:</span> arriving 5+
            minutes late forfeits the appointment and the deposit is non-refundable.
          </li>
          <li>
            Deposits are applied to your service total at checkout; forfeited spots are
            recorded as late-arrival funds.
          </li>
        </ul>

        <label className="flex items-start gap-3 rounded-xl border border-crisp-white/10 bg-crisp-white/5 px-4 py-3">
          <input
            type="checkbox"
            className="mt-1 h-4 w-4 accent-master-gold"
            checked={accepted}
            onChange={(e) => setAccepted(e.target.checked)}
          />
          <span className="text-sm text-crisp-white/85">
            I have read and accept the strict policies above.
          </span>
        </label>

        <div className="flex flex-col gap-3 sm:flex-row sm:justify-end">
          <button
            className="h-11 rounded-xl border border-crisp-white/15 bg-transparent px-5 text-sm font-semibold text-crisp-white/90 hover:bg-crisp-white/5"
            onClick={onCancel}
          >
            Cancel
          </button>
          <button
            className="h-11 rounded-xl bg-master-gold px-5 text-sm font-semibold text-obsidian disabled:opacity-40"
            disabled={!accepted}
            onClick={onAccept}
          >
            Proceed to Checkout
          </button>
        </div>
      </div>
    </Modal>
  );
}


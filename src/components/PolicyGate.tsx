"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

import type { Service } from "@/lib/services";
import { StrictPolicyModal } from "@/components/StrictPolicyModal";

export function PolicyGate({
  service,
  barberId,
  startIso,
}: {
  service: Service;
  barberId: string;
  startIso: string;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(true);
  const [accepting, setAccepting] = useState(false);

  return (
    <>
      <div className="rounded-2xl border border-crisp-white/10 bg-crisp-white/5 p-6">
        <h1 className="text-3xl sm:text-4xl">Confirm Policies</h1>
        <p className="mt-3 font-sans text-sm leading-6 text-crisp-white/70">
          This step is mandatory. Accepting policies sets a signed, httpOnly cookie so
          checkout can’t be bypassed or tampered with on the client.
        </p>
      </div>

      <StrictPolicyModal
        open={open}
        service={service}
        onCancel={() => {
          setOpen(false);
          router.push(`/book/time?serviceId=${encodeURIComponent(service.id)}`);
        }}
        onAccept={async () => {
          if (accepting) return;
          setAccepting(true);
          try {
            const res = await fetch("/api/policy/accept", {
              method: "POST",
              headers: { "content-type": "application/json" },
              body: JSON.stringify({ serviceId: service.id }),
            });
            if (!res.ok) throw new Error("Policy acceptance failed");
            router.push(
              `/book/checkout?serviceId=${encodeURIComponent(
                service.id,
              )}&barberId=${encodeURIComponent(barberId)}&start=${encodeURIComponent(startIso)}`,
            );
          } finally {
            setAccepting(false);
          }
        }}
      />
    </>
  );
}


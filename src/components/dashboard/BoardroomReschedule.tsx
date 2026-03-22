"use client";

import { useEffect, useState } from "react";

type Barber = { id: string; name: string; specialty: string | null };
type Appointment = {
  id: string;
  startAt: string;
  client: { name: string | null; phone: string | null };
  barber: { name: string; slug: string };
  service: { name: string };
};

export function BoardroomReschedule() {
  const [barbers, setBarbers] = useState<Barber[]>([]);
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [msg, setMsg] = useState("");

  useEffect(() => {
    void (async () => {
      const b = await fetch("/api/barbers").then((r) => r.json());
      if (b.ok) setBarbers(b.barbers);
      const a = await fetch("/api/ops/boardroom/appointments").then((r) => r.json());
      if (a.ok) setAppointments(a.appointments);
    })();
  }, []);

  return (
    <section className="rounded-2xl border border-crisp-white/10 bg-crisp-white/5 p-6 font-sans">
      <h2 className="text-2xl text-crisp-white">Boardroom Reschedule</h2>
      <p className="mt-2 text-sm text-crisp-white/70">
        Offer a client a transfer to a barber with an open slot. Client receives SMS and
        must explicitly accept.
      </p>
      <form
        className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2"
        onSubmit={async (e) => {
          e.preventDefault();
          setMsg("");
          const fd = new FormData(e.currentTarget);
          const body = {
            appointmentId: String(fd.get("appointmentId") || ""),
            toBarberSlug: String(fd.get("toBarberSlug") || ""),
            proposedStartIso: String(fd.get("proposedStartIso") || ""),
          };
          const res = await fetch("/api/ops/boardroom/reschedule", {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify(body),
          });
          const json = (await res.json()) as { ok: boolean; error?: string; offerId?: string };
          if (!json.ok) {
            setMsg(`Error: ${json.error ?? "failed"}`);
            return;
          }
          setMsg(`Offer sent. ID: ${json.offerId}`);
        }}
      >
        <select
          name="appointmentId"
          className="h-11 rounded-xl border border-crisp-white/10 bg-obsidian px-3 text-sm text-crisp-white sm:col-span-2"
          required
        >
          <option value="">Select appointment</option>
          {appointments.map((a) => (
            <option key={a.id} value={a.id}>
              {a.client.name ?? "Client"} • {a.service.name} • {a.barber.name} •{" "}
              {new Date(a.startAt).toLocaleString()}
            </option>
          ))}
        </select>
        <select
          name="toBarberSlug"
          className="h-11 rounded-xl border border-crisp-white/10 bg-obsidian px-3 text-sm text-crisp-white"
          required
        >
          <option value="">Target barber</option>
          {barbers.map((b) => (
            <option key={b.id} value={b.id}>
              {b.name}
            </option>
          ))}
        </select>
        <input
          name="proposedStartIso"
          type="datetime-local"
          required
          className="h-11 rounded-xl border border-crisp-white/10 bg-obsidian px-3 text-sm text-crisp-white"
        />
        <button className="h-11 rounded-xl bg-master-gold px-5 text-sm font-semibold text-obsidian sm:col-span-2">
          Send Client Approval SMS
        </button>
      </form>
      {msg ? <p className="mt-3 text-sm text-master-gold">{msg}</p> : null}
    </section>
  );
}


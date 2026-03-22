import Link from "next/link";
import { redirect } from "next/navigation";

import { prisma } from "@/lib/prisma";
import { buildClientSnapshot, buildRetentionTouches } from "@/lib/revenue-engine";

type PageProps = {
  searchParams: Promise<{ clientId?: string }>;
};

export default async function ClientPortalPage({ searchParams }: PageProps) {
  const { clientId } = await searchParams;
  if (!clientId) redirect("/");

  const client = await prisma.client.findUnique({
    where: { id: clientId },
    include: {
      appointments: {
        orderBy: { startAt: "desc" },
        take: 20,
        include: { barber: true, service: true },
      },
    },
  });
  if (!client) redirect("/");
  const snapshot = buildClientSnapshot({ client, appointments: client.appointments });
  const touches = buildRetentionTouches({
    clientName: client.name,
    lastVisitIso: snapshot.lastVisitIso ?? undefined,
  });
  const usualService = client.theUsualServiceId
    ? client.appointments.find((appt) => appt.service.id === client.theUsualServiceId)?.service.name ??
      client.theUsualServiceId
    : "Not set";

  return (
    <main className="min-h-screen bg-obsidian px-5 py-10 text-crisp-white sm:px-8">
      <div className="mx-auto max-w-5xl">
        <h1 className="text-4xl">Client Portal</h1>
        <p className="mt-3 font-sans text-sm text-crisp-white/70">
          Client memory, rebook timing, and lifecycle touches.
        </p>

        <section className="mt-6 grid grid-cols-1 gap-4 lg:grid-cols-[1.2fr_0.8fr]">
          <div className="rounded-2xl border border-crisp-white/10 bg-crisp-white/5 p-6">
            <div className="text-xs uppercase tracking-[0.2em] text-master-gold">Client Snapshot</div>
            <h2 className="mt-2 text-2xl">{client.name ?? "Client"}</h2>
            <div className="mt-3 grid grid-cols-1 gap-3 text-sm font-sans text-crisp-white/75 sm:grid-cols-2">
              <div>
                <div className="text-crisp-white/55">Preferred service</div>
                <div className="mt-1 text-crisp-white">{snapshot.preferredServiceName ?? usualService}</div>
              </div>
              <div>
                <div className="text-crisp-white/55">Preferred barber</div>
                <div className="mt-1 text-crisp-white">{snapshot.preferredBarberName ?? "Not set"}</div>
              </div>
              <div>
                <div className="text-crisp-white/55">Last visit</div>
                <div className="mt-1 text-crisp-white">
                  {snapshot.lastVisitIso ? snapshot.lastVisitIso.slice(0, 10) : "No visit yet"}
                </div>
              </div>
              <div>
                <div className="text-crisp-white/55">Due in</div>
                <div className="mt-1 text-crisp-white">
                  {snapshot.daysSinceLastVisit !== null ? `${snapshot.daysSinceLastVisit} days` : "N/A"}
                </div>
              </div>
              <div>
                <div className="text-crisp-white/55">Chair vibe</div>
                <div className="mt-1 text-crisp-white">{snapshot.chairPreference ?? "Not set"}</div>
              </div>
              <div>
                <div className="text-crisp-white/55">Drink</div>
                <div className="mt-1 text-crisp-white">{snapshot.beveragePreference ?? "Not set"}</div>
              </div>
              <div>
                <div className="text-crisp-white/55">Next visit</div>
                <div className="mt-1 text-crisp-white">
                  {snapshot.nextVisitIso ? snapshot.nextVisitIso.slice(0, 10) : "Not predicted"}
                </div>
              </div>
              <div>
                <div className="text-crisp-white/55">Reminder date</div>
                <div className="mt-1 text-crisp-white">
                  {snapshot.reminderIso ? snapshot.reminderIso.slice(0, 10) : "Not predicted"}
                </div>
              </div>
              <div>
                <div className="text-crisp-white/55">Birthday</div>
                <div className="mt-1 text-crisp-white">{snapshot.birthday ?? "Not set"}</div>
              </div>
              <div className="sm:col-span-2">
                <div className="text-crisp-white/55">Notes</div>
                <div className="mt-1 text-crisp-white">{snapshot.notes ?? "No notes on file"}</div>
              </div>
            </div>
            <div className="mt-4">
              {client.theUsualServiceId ? (
                <Link
                  href={`/book/time?serviceId=${encodeURIComponent(client.theUsualServiceId)}`}
                  className="inline-flex h-10 items-center rounded-xl bg-master-gold px-4 font-sans text-sm font-semibold text-obsidian"
                >
                  Book The Usual
                </Link>
              ) : null}
            </div>
          </div>

          <div className="rounded-2xl border border-crisp-white/10 bg-crisp-white/5 p-6">
            <h3 className="text-xl">Retention Loop</h3>
            <div className="mt-4 space-y-3">
              {touches.map((touch) => (
                <div
                  key={touch.day}
                  className="rounded-xl border border-crisp-white/10 bg-obsidian/70 px-4 py-3 font-sans text-sm"
                >
                  <div className="flex items-center justify-between gap-3">
                    <div className="text-crisp-white">{touch.label}</div>
                    <div className="text-xs text-crisp-white/45">Day {touch.day}</div>
                  </div>
                  <div className="mt-1 text-crisp-white/65">{touch.message}</div>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="mt-6 rounded-2xl border border-crisp-white/10 bg-crisp-white/5 p-6">
          <h3 className="text-xl">Lounge History</h3>
          <div className="mt-4 space-y-3">
            {client.appointments.map((a) => (
              <div
                key={a.id}
                className="rounded-xl border border-crisp-white/10 bg-obsidian/70 px-4 py-3 font-sans text-sm"
              >
                <div className="text-crisp-white">{a.service.name}</div>
                <div className="text-crisp-white/70">
                  {a.startAt.toISOString().slice(0, 10)} • {a.barber.name} • {a.status}
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>
    </main>
  );
}

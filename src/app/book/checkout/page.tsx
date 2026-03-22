import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { DateTime } from "luxon";

import { findServiceById } from "@/lib/services";
import { policyCookieName, verifyPolicyAcceptance } from "@/lib/policy";
import { SHOP_TIME_ZONE, LEAD_TIME_MIN, BUFFER_MIN } from "@/lib/booking/config";
import { getBarberBySlug } from "@/lib/booking/db";
import { CheckoutConfirm } from "@/components/CheckoutConfirm";
import { buildUpsellOptions } from "@/lib/revenue-engine";

type PageProps = {
  searchParams: Promise<{ serviceId?: string; barberId?: string; start?: string }>;
};

export default async function CheckoutPage({ searchParams }: PageProps) {
  const { serviceId, barberId, start } = await searchParams;
  if (!serviceId || !barberId || !start) redirect("/");

  const service = findServiceById(serviceId);
  if (!service) redirect("/");

  const barber = await getBarberBySlug(barberId);
  if (!barber) redirect("/");
  const upsellPlan = buildUpsellOptions({ serviceId: service.id });

  const store = await cookies();
  const value = store.get(policyCookieName(serviceId))?.value;
  const ok = verifyPolicyAcceptance(serviceId, value);
  if (!ok) redirect("/");

  // Hard-coded 1-hour rule enforced again at checkout.
  const startDt = DateTime.fromISO(start, { zone: SHOP_TIME_ZONE });
  if (!startDt.isValid) redirect("/");
  const leadGate = DateTime.now().setZone(SHOP_TIME_ZONE).plus({ minutes: LEAD_TIME_MIN });
  if (startDt < leadGate) redirect(`/book/time?serviceId=${encodeURIComponent(serviceId)}`);

  return (
    <main className="min-h-screen bg-obsidian px-5 py-10 text-crisp-white sm:px-8">
      <div className="mx-auto w-full max-w-3xl">
        <h1 className="text-3xl sm:text-4xl">Checkout Confirmation</h1>
        <p className="mt-3 font-sans text-sm leading-6 text-crisp-white/70">
          Strict policy is confirmed server-side. Finalize your protected booking with
          deposit checkout and J-curve optimized availability.
        </p>

        <div className="mt-6 rounded-2xl border border-crisp-white/10 bg-crisp-white/5 p-6 font-sans">
          <div className="text-sm text-crisp-white/80">Selected service</div>
          <div className="mt-1 text-lg font-semibold text-crisp-white">
            {service.name}
          </div>
          <div className="mt-2 text-sm text-crisp-white/70">
            Duration: {service.durationMinutes} min
          </div>
          <div className="mt-2 text-sm text-crisp-white/70">Buffer: {BUFFER_MIN} min</div>
          <div className="mt-4 text-sm text-crisp-white/80">Barber</div>
          <div className="mt-1 text-sm font-semibold text-crisp-white">{barber.name}</div>
          <div className="mt-4 text-sm text-crisp-white/80">Start time</div>
          <div className="mt-1 text-sm font-semibold text-crisp-white">
            {startDt.toFormat("cccc, LLL d 'at' h:mm a")}
          </div>
        </div>
        <CheckoutConfirm
          service={service}
          serviceId={service.id}
          barberSlug={barber.slug}
          startIso={start}
          suggestedUpsells={upsellPlan.options}
          upsellHeading={upsellPlan.heading}
          upsellRationale={upsellPlan.rationale}
        />
      </div>
    </main>
  );
}

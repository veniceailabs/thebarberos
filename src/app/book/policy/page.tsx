import { redirect } from "next/navigation";

import { findServiceById } from "@/lib/services";
import { PolicyGate } from "@/components/PolicyGate";

type PageProps = {
  searchParams: Promise<{ serviceId?: string; barberId?: string; start?: string }>;
};

export default async function PolicyPage({ searchParams }: PageProps) {
  const { serviceId, barberId, start } = await searchParams;
  if (!serviceId || !barberId || !start) redirect("/");

  const service = findServiceById(serviceId);
  if (!service) redirect("/");

  return (
    <main className="min-h-screen bg-obsidian px-5 py-10 text-crisp-white sm:px-8">
      <div className="mx-auto w-full max-w-3xl">
        <PolicyGate service={service} barberId={barberId} startIso={start} />
      </div>
    </main>
  );
}


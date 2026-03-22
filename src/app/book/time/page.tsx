import { redirect } from "next/navigation";

import { findServiceById } from "@/lib/services";
import { TimeSelection } from "@/components/TimeSelection";

type PageProps = {
  searchParams: Promise<{ serviceId?: string }>;
};

export default async function BookTimePage({ searchParams }: PageProps) {
  const { serviceId } = await searchParams;
  if (!serviceId) redirect("/");

  const service = findServiceById(serviceId);
  if (!service) redirect("/");

  return (
    <main className="min-h-screen bg-obsidian px-5 py-10 text-crisp-white sm:px-8">
      <div className="mx-auto w-full max-w-6xl">
        <TimeSelection service={service} />
      </div>
    </main>
  );
}


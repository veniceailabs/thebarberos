import Link from "next/link";

import { BrandLogo } from "@/components/BrandLogo";
import { StationsAdmin } from "@/components/admin/StationsAdmin";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export default async function DashboardStationsPage() {
  let initialStations: Array<{
    id: string;
    code: string;
    name: string;
    health: "HEALTHY" | "WARNING" | "MAINTENANCE" | "OUT_OF_SERVICE";
    notes: string | null;
    nextServiceDueAt: string | null;
  }> = [];
  try {
    const rows = await prisma.station.findMany({ orderBy: { code: "asc" } });
    initialStations = rows.map((r) => ({
      id: r.id,
      code: r.code,
      name: r.name,
      health: r.health,
      notes: r.notes,
      nextServiceDueAt: r.nextServiceDueAt ? r.nextServiceDueAt.toISOString() : null,
    }));
  } catch {
    initialStations = [];
  }

  return (
    <main className="min-h-screen bg-obsidian px-5 py-10 text-crisp-white sm:px-8">
      <div className="mx-auto w-full max-w-5xl">
        <div className="mb-6">
          <BrandLogo showWordmark={false} size={54} className="mb-3" />
          <Link href="/dashboard" className="font-sans text-sm text-master-gold">
            Back to Dashboard
          </Link>
          <h1 className="mt-2 text-4xl">Station Health</h1>
        </div>
        <StationsAdmin initialStations={initialStations} />
      </div>
    </main>
  );
}

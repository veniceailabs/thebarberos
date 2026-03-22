import Link from "next/link";

import { BrandLogo } from "@/components/BrandLogo";
import { BarbersAdmin } from "@/components/admin/BarbersAdmin";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export default async function DashboardBarbersPage() {
  let initialBarbers: Array<{
    slug: string;
    name: string;
    specialty: string | null;
    isProctor: boolean;
    commissionRate: number;
    commissionFormula: unknown;
    isActive: boolean;
  }> = [];
  try {
    initialBarbers = await prisma.barber.findMany({
      orderBy: { name: "asc" },
      select: {
        slug: true,
        name: true,
        specialty: true,
        isProctor: true,
        commissionRate: true,
        commissionFormula: true,
        isActive: true,
      },
    });
  } catch {
    initialBarbers = [];
  }

  return (
    <main className="min-h-screen bg-obsidian px-5 py-10 text-crisp-white sm:px-8">
      <div className="mx-auto w-full max-w-5xl">
        <div className="mb-6">
          <BrandLogo showWordmark={false} size={54} className="mb-3" />
          <Link href="/dashboard" className="font-sans text-sm text-master-gold">
            Back to Dashboard
          </Link>
          <h1 className="mt-2 text-4xl">Barber Management</h1>
        </div>
        <BarbersAdmin initialBarbers={initialBarbers} />
      </div>
    </main>
  );
}

import Link from "next/link";

import { BrandLogo } from "@/components/BrandLogo";
import { ClientsAdmin } from "@/components/admin/ClientsAdmin";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export default async function DashboardClientsPage() {
  let initialClients: Array<{
    id: string;
    name: string | null;
    phone: string | null;
    email: string | null;
    isVIP: boolean;
    lateCount: number;
  }> = [];
  try {
    initialClients = await prisma.client.findMany({
      orderBy: { createdAt: "desc" },
      take: 200,
      select: {
        id: true,
        name: true,
        phone: true,
        email: true,
        isVIP: true,
        lateCount: true,
      },
    });
  } catch {
    initialClients = [];
  }

  return (
    <main className="min-h-screen bg-obsidian px-5 py-10 text-crisp-white sm:px-8">
      <div className="mx-auto w-full max-w-5xl">
        <div className="mb-6">
          <BrandLogo showWordmark={false} size={54} className="mb-3" />
          <Link href="/dashboard" className="font-sans text-sm text-master-gold">
            Back to Dashboard
          </Link>
          <h1 className="mt-2 text-4xl">Client Management</h1>
        </div>
        <ClientsAdmin initialClients={initialClients} />
      </div>
    </main>
  );
}
